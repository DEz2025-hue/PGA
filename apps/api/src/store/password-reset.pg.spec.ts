import { describe, it, expect, beforeAll } from 'vitest';
import { resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import * as schema from '../db/schema';
import { PostgresStore } from './postgres.store';
import { PlatformService } from '../platform/platform.service';
import { VoterNotifier } from '../notify/voter-notifier';

/** Password-reset links on the real migrated schema (not just the in-memory store). */
let svc: PlatformService;
let store: PostgresStore;
let notifier: VoterNotifier;

const tokenFrom = (text: string) => /reset-password\?token=([A-Za-z0-9_-]+)/.exec(text)![1];
const settle = () => new Promise((r) => setTimeout(r, 50));

beforeAll(async () => {
  const pg = new PGlite();
  const db = drizzle(pg, { schema });
  await migrate(db, { migrationsFolder: resolve(__dirname, '../../drizzle') });
  store = new PostgresStore(db as never);
  notifier = new VoterNotifier({ NODE_ENV: 'test' });
  svc = new PlatformService(store, undefined, notifier);
}, 120000);

describe('password reset links (Postgres)', () => {
  it('welcome link sets a new password once; the old password and the used link stop working', async () => {
    const orgId = (await svc.createOrganization(null, 'Org', 'pg-reset')).id;
    await svc.createUser(orgId, 'new@pg-reset.test', 'New User', 'initial-password-1');
    await settle();
    const token = tokenFrom(notifier.outbox.find((m) => m.to === 'new@pg-reset.test')!.text);

    await svc.resetPassword(token, 'chosen-by-the-user-1');
    await expect(svc.login('new@pg-reset.test', 'chosen-by-the-user-1')).resolves.toMatchObject({ codeSent: true });
    await expect(svc.login('new@pg-reset.test', 'initial-password-1')).rejects.toThrow(/AUTH_FAILED/);
    await expect(svc.resetPassword(token, 'chosen-by-the-user-2')).rejects.toThrow(/RESET_INVALID/);
  });

  it('a second request replaces the first link, and two uses of one link cannot both succeed', async () => {
    const orgId = (await svc.createOrganization(null, 'Org2', 'pg-reset-2')).id;
    await svc.createUser(orgId, 'two@pg-reset-2.test', 'Two', 'initial-password-1');
    await settle();
    notifier.outbox.length = 0;
    await svc.requestPasswordReset('two@pg-reset-2.test');
    await svc.requestPasswordReset('two@pg-reset-2.test');
    const [first, second] = notifier.outbox.map((m) => tokenFrom(m.text));
    await expect(svc.resetPassword(first, 'chosen-by-the-user-1')).rejects.toThrow(/RESET_INVALID/);
    const results = await Promise.allSettled([
      svc.resetPassword(second, 'chosen-by-the-user-1'),
      svc.resetPassword(second, 'chosen-by-the-user-2'),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  });

  it('only a hash is stored, and deleting the user removes a pending link', async () => {
    const orgId = (await svc.createOrganization(null, 'Org3', 'pg-reset-3')).id;
    const owner = (await svc.createUser(orgId, 'owner@pg-reset-3.test', 'Owner', 'initial-password-1')).id;
    const staff = (await svc.createUser(orgId, 'staff@pg-reset-3.test', 'Staff', 'initial-password-1')).id;
    await svc.assignRole(owner, orgId, owner, 'organization_owner');
    await settle();
    const token = tokenFrom(notifier.outbox.filter((m) => m.to === 'staff@pg-reset-3.test').at(-1)!.text);
    const rows = await store['database'].select().from(schema.passwordResets);
    expect(rows.some((r) => r.userId === staff && r.tokenHash !== token && /^[0-9a-f]{64}$/.test(r.tokenHash))).toBe(true);
    await svc.deleteUser(owner, orgId, staff);
    const after = await store['database'].select().from(schema.passwordResets);
    expect(after.some((r) => r.userId === staff)).toBe(false);
  });
});
