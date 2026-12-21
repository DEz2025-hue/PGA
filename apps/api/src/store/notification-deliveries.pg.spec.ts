import { describe, it, expect, beforeAll } from 'vitest';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import * as schema from '../db/schema';
import { PostgresStore } from './postgres.store';
import { PlatformService } from '../platform/platform.service';
import { VoterNotifier } from '../notify/voter-notifier';

/** Per-voter delivery records and resend-to-failed on the real migrated schema. */
let svc: PlatformService;
let store: PostgresStore;
let notifier: VoterNotifier;

const future = (m: number) => new Date(Date.now() + m * 60_000).toISOString();

beforeAll(async () => {
  const pg = new PGlite();
  const db = drizzle(pg, { schema });
  await migrate(db, { migrationsFolder: resolve(__dirname, '../../drizzle') });
  store = new PostgresStore(db as never);
  notifier = new VoterNotifier({ NODE_ENV: 'test' });
  svc = new PlatformService(store, undefined, notifier);
}, 120000);

async function finished(electionId: string, id: string) {
  const deadline = Date.now() + 8000;
  for (;;) {
    const b = (await store.listNotificationBatches(electionId)).find((x) => x.id === id);
    if (b && (b.status === 'completed' || b.status === 'failed')) return b;
    if (Date.now() > deadline) throw new Error('batch did not finish');
    await new Promise((r) => setTimeout(r, 50));
  }
}

describe('notification deliveries (Postgres)', () => {
  it('stores who failed, resends only to them, and updates their record', async () => {
    const orgId = (await svc.createOrganization(null, 'Org', 'pg-deliv')).id;
    const adminId = (await svc.createUser(orgId, 'admin@pg-deliv.test', 'Admin', 'initial-password-1')).id;
    const electionId = (await svc.createElection(adminId, orgId, {
      name: 'E', votingOpensAt: future(60), votingClosesAt: future(120),
    })).id;
    await svc.assignRole(adminId, orgId, adminId, 'organization_owner', electionId);
    const pos = await svc.addPosition(adminId, electionId, 'Director', 1, 1);
    await svc.addCandidate(adminId, electionId, pos.id, 'A');
    await svc.transition(adminId, electionId, 'CONFIGURED');
    await svc.transition(adminId, electionId, 'REGISTRATION');
    await svc.importRegister(adminId, electionId,
      ['memberId,fullName,email,phone', 'P1,Ada,ada@ok.test,', 'P2,Ben,ben@bad.test,'].join('\n'));

    const bad = new Set(['ben@bad.test']);
    const attempts: string[] = [];
    const original = notifier.send.bind(notifier);
    notifier.send = (async (m: { email?: string }) => {
      attempts.push(m.email ?? '');
      if (m.email && bad.has(m.email)) throw new Error('mailbox does not exist');
      return original(m as never);
    }) as never;

    const first = await finished(electionId, (await svc.notifyVoters(adminId, electionId, 'invite')).id);
    expect([first.sent, first.failed]).toEqual([1, 1]);
    expect((await svc.listFailedDeliveries(electionId, 'invite')).map((f) => f.memberId)).toEqual(['P2']);

    bad.clear();
    attempts.length = 0;
    const retry = await finished(electionId, (await svc.resendFailed(adminId, electionId, 'invite')).id);
    expect([retry.sent, retry.failed]).toEqual([1, 0]);
    expect(attempts).toEqual(['ben@bad.test']);
    expect(await svc.listFailedDeliveries(electionId, 'invite')).toEqual([]);
    expect((await store.listNotificationDeliveries(electionId, 'invite')).length).toBe(3); // 2 + 1 retry
  });

  it('turns a provider bounce into a failed delivery (case-insensitive address, recent sends only)', async () => {
    const orgId = (await svc.createOrganization(null, 'Org B', 'pg-bounce')).id;
    const adminId = (await svc.createUser(orgId, 'admin@pg-bounce.test', 'Admin', 'initial-password-1')).id;
    const electionId = (await svc.createElection(adminId, orgId, {
      name: 'E', votingOpensAt: future(60), votingClosesAt: future(120),
    })).id;
    await svc.assignRole(adminId, orgId, adminId, 'organization_owner', electionId);
    const pos = await svc.addPosition(adminId, electionId, 'Director', 1, 1);
    await svc.addCandidate(adminId, electionId, pos.id, 'A');
    await svc.transition(adminId, electionId, 'CONFIGURED');
    await svc.transition(adminId, electionId, 'REGISTRATION');
    await svc.importRegister(adminId, electionId,
      ['memberId,fullName,email,phone', 'Q1,Ann,Ann@Mixed.test,', 'Q2,Bo,bo@fine.test,'].join('\n'));
    const batch = await finished(electionId, (await svc.notifyVoters(adminId, electionId, 'invite')).id);
    expect(batch.sent).toBe(2);

    expect(await svc.recordBounces([{ email: 'ANN@mixed.test', reason: 'ann@mixed.test no such user' }])).toBe(1);
    const after = (await store.listNotificationBatches(electionId))[0];
    expect([after.sent, after.failed]).toEqual([1, 1]);
    const failed = await svc.listFailedDeliveries(electionId, 'invite');
    expect(failed.map((f) => f.memberId)).toEqual(['Q1']);
    expect(failed[0].error).toBe('bounced: [email] no such user');
    // Already failed, and an unknown address: nothing more changes.
    expect(await svc.recordBounces([{ email: 'ann@mixed.test', reason: 'x' }, { email: 'nobody@x.test', reason: 'x' }])).toBe(0);
  });
});
