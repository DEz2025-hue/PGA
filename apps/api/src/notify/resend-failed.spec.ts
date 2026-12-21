import { describe, it, expect, beforeEach } from 'vitest';
import { PlatformService } from '../platform/platform.service';
import { InMemoryStore } from '../store/memory.store';
import type { NotificationBatch } from '../store/types';

type Notifier = { send: (m: { email?: string; phone?: string }) => Promise<unknown>; outbox: { to: string }[] };

let svc: PlatformService;
let store: InMemoryStore;
let electionId: string;
let adminId: string;
let notifier: Notifier;
let bouncing: Set<string>;
let attempts: string[];

const future = (m: number) => new Date(Date.now() + m * 60_000).toISOString();

async function waitForBatch(id: string): Promise<NotificationBatch> {
  const deadline = Date.now() + 5000;
  for (;;) {
    const b = (await store.listNotificationBatches(electionId)).find((x) => x.id === id);
    if (b && (b.status === 'completed' || b.status === 'failed')) return b;
    if (Date.now() > deadline) throw new Error('batch did not finish in time');
    await new Promise((r) => setTimeout(r, 25));
  }
}

beforeEach(async () => {
  svc = new PlatformService();
  store = svc.store as InMemoryStore;
  const orgId = (await svc.createOrganization(null, 'Resend Org', 'resend-org')).id;
  adminId = (await svc.createUser(orgId, 'admin@resend.org', 'Admin', 'pw-long-enough-1')).id;
  electionId = (await svc.createElection(adminId, orgId, {
    name: 'Resend Election', votingOpensAt: future(60), votingClosesAt: future(120),
  })).id;
  await svc.assignRole(adminId, orgId, adminId, 'organization_owner', electionId);
  const position = await svc.addPosition(adminId, electionId, 'Director', 1, 1);
  await svc.addCandidate(adminId, electionId, position.id, 'Candidate A');
  await svc.transition(adminId, electionId, 'CONFIGURED');
  await svc.transition(adminId, electionId, 'REGISTRATION');
  await svc.importRegister(adminId, electionId, [
    'memberId,fullName,email,phone',
    'R001,Ada,ada@good.example,',
    'R002,Ben,ben@bounce.example,',
    'R003,Cy,cy@bounce.example,',
    'R004,Dee,dee@good.example,',
  ].join('\n'));

  // Make the provider refuse certain addresses, as a real one does for bad mailboxes.
  notifier = (svc as unknown as { voterNotifier: Notifier }).voterNotifier;
  bouncing = new Set(['ben@bounce.example', 'cy@bounce.example']);
  attempts = [];
  const original = notifier.send.bind(notifier);
  notifier.send = async (m) => {
    attempts.push(m.email ?? m.phone ?? '');
    if (m.email && bouncing.has(m.email)) throw new Error(`Provider rejected ${m.email}: mailbox does not exist`);
    return original(m);
  };
});

describe('failed delivery tracking and resend', () => {
  it('records who each send failed for, without leaking the address into the reason', async () => {
    const done = await waitForBatch((await svc.notifyVoters(adminId, electionId, 'invite')).id);
    expect(done.sent).toBe(2);
    expect(done.failed).toBe(2);
    const failed = await svc.listFailedDeliveries(electionId, 'invite');
    expect(failed.map((f) => f.memberId).sort()).toEqual(['R002', 'R003']);
    expect(failed[0].error).toBe('Provider rejected mailbox does not exist');
    expect(failed.every((f) => !/@/.test(f.error ?? ''))).toBe(true);
  });

  it('resends only to the voters that failed', async () => {
    await waitForBatch((await svc.notifyVoters(adminId, electionId, 'invite')).id);
    bouncing.clear(); // the addresses were corrected
    attempts.length = 0;
    const retry = await svc.resendFailed(adminId, electionId, 'invite');
    expect(retry.total).toBe(2);
    const done = await waitForBatch(retry.id);
    expect(done.sent).toBe(2);
    expect(done.failed).toBe(0);
    expect(attempts.sort()).toEqual(['ben@bounce.example', 'cy@bounce.example']); // never the two who got it
    expect(await svc.listFailedDeliveries(electionId, 'invite')).toEqual([]);
  });

  it('keeps a voter on the failed list while they still fail, and drops only those fixed', async () => {
    await waitForBatch((await svc.notifyVoters(adminId, electionId, 'invite')).id);
    bouncing.delete('ben@bounce.example');
    await waitForBatch((await svc.resendFailed(adminId, electionId, 'invite')).id);
    const still = await svc.listFailedDeliveries(electionId, 'invite');
    expect(still.map((f) => f.memberId)).toEqual(['R003']);
  });

  it('refuses when nothing failed, and while a send is still running', async () => {
    bouncing.clear();
    await waitForBatch((await svc.notifyVoters(adminId, electionId, 'invite')).id);
    await expect(svc.resendFailed(adminId, electionId, 'invite')).rejects.toThrow(/NOTHING_TO_RESEND/);

    bouncing.add('ben@bounce.example');
    await waitForBatch((await svc.notifyVoters(adminId, electionId, 'invite')).id);
    await store.insertNotificationBatch({
      id: 'running-batch', electionId, organizationId: 'o', kind: 'invite', status: 'running',
      total: 1, sent: 0, failed: 0, skipped: 0, createdAt: new Date().toISOString(), completedAt: null,
    });
    await expect(svc.resendFailed(adminId, electionId, 'invite')).rejects.toThrow(/NOTIFICATION_RUNNING/);
  });

  it('does not re-send to a voter who has since voted (reminders)', async () => {
    await waitForBatch((await svc.notifyVoters(adminId, electionId, 'invite')).id);
    const ben = (await store.listVoters(electionId)).find((v) => v.memberId === 'R002')!;
    const ent = (await store.listEntitlements(electionId)).find((e) => e.voterRecordId === ben.id)!;
    ent.consumedAt = new Date().toISOString();
    // A reminder only goes to voters yet to vote, so a voted-and-failed voter is not chased.
    await svc.store.insertNotificationBatch({
      id: 'rem', electionId, organizationId: 'o', kind: 'reminder_open', status: 'completed',
      total: 2, sent: 0, failed: 2, skipped: 0, createdAt: new Date().toISOString(), completedAt: new Date().toISOString(),
    });
    await store.recordNotificationDeliveries(['R002', 'R003'].map((m) => ({
      batchId: 'rem', electionId, kind: 'reminder_open' as const, status: 'failed' as const, error: 'x',
      voterRecordId: (store.voters.find((v) => v.memberId === m)!).id, createdAt: new Date().toISOString(),
    })));
    const failed = await svc.listFailedDeliveries(electionId, 'reminder_open');
    expect(failed.map((f) => f.memberId)).toEqual(['R003']);
  });
});
