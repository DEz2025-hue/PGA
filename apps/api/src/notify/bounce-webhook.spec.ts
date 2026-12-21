import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PlatformService } from '../platform/platform.service';
import { WebhooksController } from '../platform/platform.controller';
import { InMemoryStore } from '../store/memory.store';
import { parseBounceEvents, webhookTokenValid } from '../mail/bounce-events';

const SECRET = 'a-long-shared-secret-value';
const future = (m: number) => new Date(Date.now() + m * 60_000).toISOString();

describe('bounce event parsing', () => {
  it('reads Brevo, Resend and SendGrid shapes, and only real failures', () => {
    expect(parseBounceEvents('brevo', { event: 'hard_bounce', email: 'A@X.org', reason: 'no such user' }))
      .toEqual([{ email: 'a@x.org', reason: 'no such user' }]);
    expect(parseBounceEvents('brevo', { event: 'delivered', email: 'a@x.org' })).toEqual([]);
    expect(parseBounceEvents('brevo', { event: 'opened', email: 'a@x.org' })).toEqual([]);
    expect(parseBounceEvents('resend', { type: 'email.bounced', data: { to: ['b@x.org'], bounce: { message: 'mailbox full' } } }))
      .toEqual([{ email: 'b@x.org', reason: 'mailbox full' }]);
    expect(parseBounceEvents('resend', { type: 'email.delivered', data: { to: ['b@x.org'] } })).toEqual([]);
    expect(parseBounceEvents('sendgrid', [
      { event: 'bounce', email: 'c@x.org', reason: '550 rejected' },
      { event: 'delivered', email: 'd@x.org' },
      { event: 'dropped', email: 'e@x.org' },
    ])).toEqual([{ email: 'c@x.org', reason: '550 rejected' }, { email: 'e@x.org', reason: 'dropped' }]);
  });

  it('ignores junk payloads instead of throwing', () => {
    for (const p of [null, undefined, 'x', 5, [], {}, [null], { data: 3 }]) {
      for (const prov of ['brevo', 'resend', 'sendgrid'] as const) expect(() => parseBounceEvents(prov, p)).not.toThrow();
    }
  });

  it('checks the shared secret, refusing missing, wrong and short ones', () => {
    expect(webhookTokenValid(SECRET, SECRET)).toBe(true);
    expect(webhookTokenValid('nope-nope-nope-nope', SECRET)).toBe(false);
    expect(webhookTokenValid(undefined, SECRET)).toBe(false);
    expect(webhookTokenValid('short', 'short')).toBe(false);
    expect(webhookTokenValid(SECRET, undefined)).toBe(false);
  });
});

describe('bounce webhook', () => {
  let svc: PlatformService;
  let store: InMemoryStore;
  let ctl: WebhooksController;
  let electionId: string;
  let adminId: string;

  beforeEach(async () => {
    process.env.EMAIL_WEBHOOK_SECRET = SECRET;
    svc = new PlatformService();
    store = svc.store as InMemoryStore;
    ctl = new WebhooksController(svc);
    const orgId = (await svc.createOrganization(null, 'Bounce Org', 'bounce-org')).id;
    adminId = (await svc.createUser(orgId, 'admin@bounce.org', 'Admin', 'pw-long-enough-1')).id;
    electionId = (await svc.createElection(adminId, orgId, { name: 'E', votingOpensAt: future(60), votingClosesAt: future(120) })).id;
    await svc.assignRole(adminId, orgId, adminId, 'organization_owner', electionId);
    const pos = await svc.addPosition(adminId, electionId, 'Director', 1, 1);
    await svc.addCandidate(adminId, electionId, pos.id, 'A');
    await svc.transition(adminId, electionId, 'CONFIGURED');
    await svc.transition(adminId, electionId, 'REGISTRATION');
    await svc.importRegister(adminId, electionId, ['memberId,fullName,email,phone', 'B1,Ada,ada@ok.test,', 'B2,Ben,ben@dead.test,'].join('\n'));
    const batch = await svc.notifyVoters(adminId, electionId, 'invite');
    for (;;) {
      const b = (await store.listNotificationBatches(electionId)).find((x) => x.id === batch.id)!;
      if (b.status === 'completed') break;
      await new Promise((r) => setTimeout(r, 20));
    }
  });
  afterEach(() => { delete process.env.EMAIL_WEBHOOK_SECRET; });

  it('turns a provider bounce into a failed delivery, fixes the counts, and allows a resend to just that voter', async () => {
    expect((await store.listNotificationBatches(electionId))[0]).toMatchObject({ sent: 2, failed: 0 });
    expect(await svc.listFailedDeliveries(electionId, 'invite')).toEqual([]); // accepted by the provider, looked fine

    const res = await ctl.emailEvents('brevo', SECRET, { event: 'hard_bounce', email: 'BEN@dead.test', reason: 'ben@dead.test: no such mailbox' });
    expect(res).toEqual({ received: 1, updated: 1 });

    expect((await store.listNotificationBatches(electionId))[0]).toMatchObject({ sent: 1, failed: 1 });
    const failed = await svc.listFailedDeliveries(electionId, 'invite');
    expect(failed.map((f) => f.memberId)).toEqual(['B2']);
    expect(failed[0].error).toMatch(/^bounced: /);
    expect(failed[0].error).toBe('bounced: no such mailbox');
    expect(failed[0].error).not.toContain('@');

    // A second report for the same address changes nothing (already failed).
    expect(await ctl.emailEvents('brevo', SECRET, { event: 'hard_bounce', email: 'ben@dead.test' })).toEqual({ received: 1, updated: 0 });

    const retry = await svc.resendFailed(adminId, electionId, 'invite');
    expect(retry.total).toBe(1);
  });

  it('ignores bounces for addresses we never sent to, and non-failure events', async () => {
    expect(await ctl.emailEvents('sendgrid', SECRET, [{ event: 'bounce', email: 'stranger@else.test' }])).toEqual({ received: 1, updated: 0 });
    expect(await ctl.emailEvents('sendgrid', SECRET, [{ event: 'delivered', email: 'ben@dead.test' }])).toEqual({ received: 0, updated: 0 });
    expect(await svc.listFailedDeliveries(electionId, 'invite')).toEqual([]);
  });

  it('refuses a wrong or missing token and an unknown provider, and is off without a secret', async () => {
    await expect(ctl.emailEvents('brevo', 'wrong-wrong-wrong-wrong', {})).rejects.toBeInstanceOf(ForbiddenException);
    await expect(ctl.emailEvents('brevo', undefined, {})).rejects.toBeInstanceOf(ForbiddenException);
    await expect(ctl.emailEvents('mailgun', SECRET, {})).rejects.toBeInstanceOf(ForbiddenException);
    delete process.env.EMAIL_WEBHOOK_SECRET;
    await expect(ctl.emailEvents('brevo', SECRET, {})).rejects.toBeInstanceOf(NotFoundException);
  });
});
