'use client';

import Link from 'next/link';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Alert, Button, Field, Input, Skeleton } from '../../components/ui';
import { AuthLayout } from '../../components/saas';
import { requestPasswordReset } from '../../lib/auth';
import { friendlyFromUnknown, type FriendlyError } from '../../lib/errors';

function ForgotPasswordForm() {
  const params = useSearchParams();
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [devLink, setDevLink] = useState('');
  const [error, setError] = useState<FriendlyError | null>(null);

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      const r = await requestPasswordReset(email.trim());
      setDevLink(r.devLink ?? '');
      setDone(true);
    } catch (err) {
      setError(friendlyFromUnknown(err));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <>
        <Alert kind="success" title="Check your email">
          If <strong>{email.trim()}</strong> belongs to an account, we have sent a link to choose a new password. It works once and expires in one hour.
        </Alert>
        {devLink && <Alert kind="info">Test mode - <a href={devLink}>open the reset link</a></Alert>}
        <p className="muted small">Nothing arrived? Check your spam folder first.</p>
        <Button type="button" variant="ghost" size="sm" onClick={() => setDone(false)}>Try a different address</Button>
      </>
    );
  }

  return (
    <>
      {error && (
        <Alert kind={error.severity === 'guidance' ? 'warning' : 'error'} title={error.title}>
          {error.message}
          {error.hint && <div className="alert-hint">{error.hint}</div>}
        </Alert>
      )}
      <form className="inline-form" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <Field label="Email" htmlFor="forgot-email">
          <Input id="forgot-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required autoFocus />
        </Field>
        <Button type="submit" variant="primary" size="lg" block disabled={busy || !email.trim()}>{busy ? 'Sending…' : 'Email me a reset link'}</Button>
      </form>
    </>
  );
}

export default function ForgotPasswordPage() {
  return (
    <AuthLayout
      eyebrow="Account"
      title="Reset your password"
      lede="Enter the email address of your account and we will send you a link to choose a new password."
      footer={<><Link href="/login">Back to sign in</Link></>}
    >
      <Suspense fallback={<Skeleton lines={3} />}>
        <ForgotPasswordForm />
      </Suspense>
    </AuthLayout>
  );
}
