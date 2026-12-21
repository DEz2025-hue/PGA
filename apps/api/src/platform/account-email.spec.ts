import { beforeEach, describe, expect, it } from 'vitest';
import { PlatformService } from './platform.service';
import { InMemoryStore } from '../store/memory.store';
import { VoterNotifier } from '../notify/voter-notifier';
import { passwordResetLink, webBaseUrl } from '../mail/account-emails';

let svc: PlatformService;
let store: InMemoryStore;
let notifier: VoterNotifier;
let orgId: string;
let DEE = '';
let n = 0;

const settle = () => new Promise((r) => setTimeout(r, 25));
const tokenFrom = (text: string) => {
  const m = /reset-password\?token=([A-Za-z0-9_-]+)/.exec(text);
  if (!m) throw new Error('no reset link in email');
  return m[1];
};
const mailsTo = (email: string) => notifier.outbox.filter((m) => m.to === email);

beforeEach(async () => {
  DEE = `dee-${++n}@example.org`;
  notifier = new VoterNotifier({ NODE_ENV: 'test' });
  svc = new PlatformService(undefined, undefined, notifier);
  store = svc.store as InMemoryStore;
  orgId = (await svc.createOrganization(null, 'Example Organization', 'example')).id;
});

describe('welcome email on account creation', () => {
  it('emails the new user a sign-in address and a one-time link to set their own password', async () => {
    await svc.createUser(orgId, 'ada@example.org', 'Ada Kamara', 'initial-password-1');
    await settle();
    const [mail] = mailsTo('ada@example.org');
    expect(mail.subject).toBe('Your PGA account is ready');
    expect(mail.text).toContain('Hello Ada Kamara');
    expect(mail.text).toContain('Example Organization');
    expect(mail.text).toContain('ada@example.org');
    expect(mail.text).toMatch(/\/reset-password\?token=/);
    expect(mail.text).toContain('/login');
  });

  it('never puts the password in the email', async () => {
    await svc.createUser(orgId, 'ben@example.org', 'Ben Kollie', 'initial-password-1');
    await settle();
    expect(mailsTo('ben@example.org')[0].text).not.toContain('initial-password-1');
  });

  it('is also sent when an organization is created with its first administrator', async () => {
    await svc.createOrganization('platform-actor', 'Second Org', 'second', {
      email: 'owner@second.org', displayName: 'Owner', password: 'owner-password-1', role: 'organization_owner',
    });
    await settle();
    expect(mailsTo('owner@second.org')).toHaveLength(1);
  });

  it('does not block or break account creation when the email cannot be sent', async () => {
    const failing = { send: async () => { throw new Error('mail server down'); }, outbox: [], lastError: null } as unknown as VoterNotifier;
    const s = new PlatformService(undefined, undefined, failing);
    const org = await s.createOrganization(null, 'Other', 'other');
    const user = await s.createUser(org.id, 'c@other.org', 'Cee', 'initial-password-1');
    expect(user.email).toBe('c@other.org');
    await settle();
    const audit = await (s.store as InMemoryStore).listAudit?.();
    expect(JSON.stringify(audit ?? [])).toContain('user.welcomeEmail');
  });

  it('the link works once: the user sets a password, signs in with it, and the old one stops working', async () => {
    await svc.createUser(orgId, 'cy@example.org', 'Cy', 'initial-password-1');
    await settle();
    const token = tokenFrom(mailsTo('cy@example.org')[0].text);
    await expect(svc.resetPassword(token, 'a-brand-new-password')).resolves.toEqual({ reset: true });
    await expect(svc.login('cy@example.org', 'a-brand-new-password')).resolves.toMatchObject({ codeSent: true });
    await expect(svc.login('cy@example.org', 'initial-password-1')).rejects.toThrow(/AUTH_FAILED/);
    await expect(svc.resetPassword(token, 'another-new-password')).rejects.toThrow(/RESET_INVALID/);
  });
});

describe('password reset', () => {
  async function user(email = DEE) {
    const u = await svc.createUser(orgId, email, 'Dee', 'initial-password-1');
    await settle();
    notifier.outbox.length = 0;
    return u;
  }

  it('"forgot password" emails a reset link to a real account', async () => {
    await user();
    const r = await svc.requestPasswordReset(DEE);
    expect(r.sent).toBe(true);
    const [mail] = mailsTo(DEE);
    expect(mail.subject).toBe('Reset your PGA password');
    expect(mail.text).toMatch(/\/reset-password\?token=/);
  });

  it('gives the same answer for an address with no account, and sends nothing', async () => {
    await user();
    const r = await svc.requestPasswordReset('nobody@example.org');
    expect(r.sent).toBe(true);
    expect(notifier.outbox).toHaveLength(0);
  });

  it('a new request replaces the earlier link', async () => {
    await user();
    await svc.requestPasswordReset(DEE);
    const first = tokenFrom(mailsTo(DEE)[0].text);
    await svc.requestPasswordReset(DEE);
    const second = tokenFrom(mailsTo(DEE)[1].text);
    expect(second).not.toBe(first);
    await expect(svc.resetPassword(first, 'a-brand-new-password')).rejects.toThrow(/RESET_INVALID/);
    await expect(svc.resetPassword(second, 'a-brand-new-password')).resolves.toEqual({ reset: true });
  });

  it('an expired link is refused', async () => {
    const u = await user();
    await svc.requestPasswordReset(DEE);
    const token = tokenFrom(mailsTo(DEE)[0].text);
    store.passwordResets.get(u.id)!.expiresAt = Date.now() - 1000;
    await expect(svc.resetPassword(token, 'a-brand-new-password')).rejects.toThrow(/RESET_INVALID/);
  });

  it('a guessed or empty token is refused', async () => {
    await user();
    await expect(svc.resetPassword('not-a-real-token', 'a-brand-new-password')).rejects.toThrow(/RESET_INVALID/);
    await expect(svc.resetPassword('', 'a-brand-new-password')).rejects.toThrow(/RESET_INVALID/);
  });

  it('a weak new password is refused and the link still works afterwards', async () => {
    await user();
    await svc.requestPasswordReset(DEE);
    const token = tokenFrom(mailsTo(DEE)[0].text);
    await expect(svc.resetPassword(token, 'short')).rejects.toThrow(/WEAK_PASSWORD/);
    await expect(svc.resetPassword(token, 'a-long-enough-password')).resolves.toEqual({ reset: true });
  });

  it('resetting the password signs the user out everywhere', async () => {
    await user();
    const step = await svc.login(DEE, 'initial-password-1');
    const session = await svc.verifyLogin(DEE, step.devCode!);
    expect(await svc.principalForToken(session.token)).not.toBeNull();
    await svc.requestPasswordReset(DEE);
    await svc.resetPassword(tokenFrom(mailsTo(DEE)[0].text), 'a-brand-new-password');
    expect(await svc.principalForToken(session.token)).toBeNull();
  });

  it('a reset lifts a sign-in lockout', async () => {
    await user();
    for (let i = 0; i < 8; i++) await svc.login(DEE, 'wrong-password-x').catch(() => undefined);
    await expect(svc.login(DEE, 'initial-password-1')).rejects.toThrow(/AUTH_LOCKED/);
    await svc.requestPasswordReset(DEE);
    await svc.resetPassword(tokenFrom(mailsTo(DEE)[0].text), 'a-brand-new-password');
    await expect(svc.login(DEE, 'a-brand-new-password')).resolves.toMatchObject({ codeSent: true });
  });

  it('limits reset requests per address', async () => {
    await user();
    for (let i = 0; i < 3; i++) await svc.requestPasswordReset(DEE);
    await expect(svc.requestPasswordReset(DEE)).rejects.toThrow(/RATE_LIMITED/);
  });

  it('rejects something that is not an email address', async () => {
    await expect(svc.requestPasswordReset('not-an-email')).rejects.toThrow(/INVALID_INPUT/);
  });

  it('stores only a hash of the link, never the link itself', async () => {
    const u = await user();
    await svc.requestPasswordReset(DEE);
    const token = tokenFrom(mailsTo(DEE)[0].text);
    const stored = store.passwordResets.get(u.id)!;
    expect(stored.tokenHash).not.toContain(token);
    expect(stored.tokenHash).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('link building', () => {
  it('uses the public site address, taking the first when several are listed', () => {
    expect(webBaseUrl({ WEB_ORIGIN: 'https://pgaserviceslr.com/, https://other.app' } as NodeJS.ProcessEnv)).toBe('https://pgaserviceslr.com');
    expect(webBaseUrl({ PUBLIC_WEB_URL: 'https://pga.example', WEB_ORIGIN: 'https://x.app' } as NodeJS.ProcessEnv)).toBe('https://pga.example');
    expect(passwordResetLink('a b', { WEB_ORIGIN: 'https://pgaserviceslr.com' } as NodeJS.ProcessEnv)).toBe('https://pgaserviceslr.com/reset-password?token=a%20b');
  });
});
