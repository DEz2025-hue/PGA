import { NO_REPLY_NOTE } from '../notify/voter-notifier';

/**
 * Emails about a staff account: the welcome message sent when an account is created, and the
 * "forgot password" message. Both carry a one-time link to set a new password. Neither ever
 * contains a password.
 */

export interface AccountEmail { subject: string; text: string }

/** Public address of the website, used to build links. The first entry wins if several are listed. */
export function webBaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const raw = env.PUBLIC_WEB_URL ?? env.WEB_ORIGIN ?? 'http://localhost:3000';
  return (raw.split(',')[0] ?? '').trim().replace(/\/+$/, '');
}

export function passwordResetLink(token: string, env: NodeJS.ProcessEnv = process.env): string {
  return `${webBaseUrl(env)}/reset-password?token=${encodeURIComponent(token)}`;
}

function hours(ms: number): string {
  const h = Math.round(ms / 3_600_000);
  if (h >= 48 && h % 24 === 0) return `${h / 24} days`;
  return h === 1 ? '1 hour' : `${h} hours`;
}

export function renderWelcomeEmail(ctx: {
  displayName: string; email: string; organizationName: string | null; resetLink: string; ttlMs: number; env?: NodeJS.ProcessEnv;
}): AccountEmail {
  const where = ctx.organizationName ? ` for ${ctx.organizationName}` : '';
  const signIn = `${webBaseUrl(ctx.env)}/login`;
  return {
    subject: 'Your PGA account is ready',
    text:
      `Hello ${ctx.displayName},\n\n` +
      `An account${where} has been created for you on PGA, the election platform.\n\n` +
      `Your sign-in email: ${ctx.email}\n\n` +
      `Choose your own password with this link (it works once and expires in ${hours(ctx.ttlMs)}):\n${ctx.resetLink}\n\n` +
      `After that, sign in at ${signIn}. Each time you sign in we also email you a 6-digit code, so keep this mailbox secure.\n\n` +
      `If you were not expecting this account, you can ignore this message and nothing will change.` + NO_REPLY_NOTE,
  };
}

export function renderPasswordResetEmail(ctx: { displayName: string; resetLink: string; ttlMs: number }): AccountEmail {
  return {
    subject: 'Reset your PGA password',
    text:
      `Hello ${ctx.displayName},\n\n` +
      `We received a request to reset the password for your PGA account.\n\n` +
      `Choose a new password with this link (it works once and expires in ${hours(ctx.ttlMs)}):\n${ctx.resetLink}\n\n` +
      `If you did not ask for this, ignore this message: your password stays the same. ` +
      `Do not forward this email, because anyone with the link can set a new password.` + NO_REPLY_NOTE,
  };
}
