import { timingSafeEqual } from 'node:crypto';
import type { EmailProvider } from './email-api';

/**
 * Delivery problems reported back by the email provider after it accepted a
 * message (dead mailbox, blocked, rejected by the recipient's server).
 *
 * Each provider posts a different shape; this turns them into one list. Only
 * permanent or recipient-side failures count, never "delayed" or "opened".
 */
export interface BounceEvent {
  email: string;
  reason: string;
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const norm = (v: unknown): string => str(v).toLowerCase().replace(/[^a-z]/g, '');

const BREVO_FAILURES = new Set(['hardbounce', 'softbounce', 'blocked', 'invalidemail', 'error']);
const SENDGRID_FAILURES = new Set(['bounce', 'dropped', 'blocked']);

export function parseBounceEvents(provider: EmailProvider, payload: unknown): BounceEvent[] {
  const out: BounceEvent[] = [];
  const add = (email: unknown, reason: unknown, fallback: string) => {
    const address = str(email).trim().toLowerCase();
    if (address.includes('@')) out.push({ email: address, reason: str(reason).trim() || fallback });
  };

  if (provider === 'brevo') {
    const items = Array.isArray(payload) ? payload : [payload];
    for (const raw of items) {
      const e = (raw ?? {}) as Record<string, unknown>;
      const kind = norm(e.event);
      if (BREVO_FAILURES.has(kind)) add(e.email, e.reason, kind);
    }
  } else if (provider === 'resend') {
    const e = (payload ?? {}) as { type?: unknown; data?: { to?: unknown; bounce?: { message?: unknown } } };
    if (str(e.type) === 'email.bounced') {
      const to = Array.isArray(e.data?.to) ? e.data!.to : [e.data?.to];
      for (const address of to) add(address, e.data?.bounce?.message, 'bounced');
    }
  } else if (provider === 'sendgrid') {
    const items = Array.isArray(payload) ? payload : [];
    for (const raw of items) {
      const e = (raw ?? {}) as Record<string, unknown>;
      const kind = norm(e.event);
      if (SENDGRID_FAILURES.has(kind)) add(e.email, e.reason, kind);
    }
  }
  return out;
}

export function isEmailProvider(v: string): v is EmailProvider {
  return v === 'brevo' || v === 'resend' || v === 'sendgrid';
}

/** Constant-time comparison of the shared secret in the webhook URL. */
export function webhookTokenValid(given: unknown, expected: string | undefined): boolean {
  if (!expected || expected.length < 16 || typeof given !== 'string') return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
