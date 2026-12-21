'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Alert, Button, Field, Input, Skeleton } from '../../components/ui';
import { AuthLayout } from '../../components/saas';
import { resetPassword } from '../../lib/auth';
import { friendlyFromUnknown, type FriendlyError } from '../../lib/errors';

const MIN_LENGTH = 12;

function ResetPasswordForm() {
  const params = useSearchParams();
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<FriendlyError | null>(null);

  // Take the token from the link, then take it out of the address bar so it is not left in history or shared by accident.
  useEffect(() => {
    const t = params.get('token');
    if (t) {
      setToken(t);
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [params]);

  const tooShort = password.length > 0 && password.length < MIN_LENGTH;
  const mismatch = confirm.length > 0 && confirm !== password;

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      await resetPassword(token, password);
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
        <Alert kind="success" title="Your password has been set">
          You can now sign in with your new password. Any device that was signed in has been signed out.
        </Alert>
        <Link href="/login"><Button variant="primary" size="lg" block>Go to sign in</Button></Link>
      </>
    );
  }

  if (!token) {
    return (
      <Alert kind="warning" title="This link is incomplete">
        Open the link from your email again, or <Link href="/forgot-password">ask for a new one</Link>.
      </Alert>
    );
  }

  return (
    <>
      {error && (
        <Alert kind={error.severity === 'guidance' ? 'warning' : 'error'} title={error.title}>
          {error.message}
          {error.hint && <div className="alert-hint">{error.hint}</div>}
          {error.code === 'RESET_INVALID' && <div className="alert-hint"><Link href="/forgot-password">Get a new link</Link></div>}
        </Alert>
      )}
      <form className="inline-form" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <Field label="New password" htmlFor="reset-password" hint={`At least ${MIN_LENGTH} characters.`}>
          <Input id="reset-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required autoFocus />
        </Field>
        {tooShort && <p className="muted small" role="status">Keep going: {MIN_LENGTH - password.length} more character{MIN_LENGTH - password.length === 1 ? '' : 's'}.</p>}
        <Field label="Confirm new password" htmlFor="reset-confirm">
          <Input id="reset-confirm" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
        </Field>
        {mismatch && <p className="muted small" role="status">The two passwords do not match yet.</p>}
        <Button type="submit" variant="primary" size="lg" block disabled={busy || password.length < MIN_LENGTH || password !== confirm}>
          {busy ? 'Saving…' : 'Set password'}
        </Button>
      </form>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthLayout
      eyebrow="Account"
      title="Choose a password"
      lede="Pick a new password for your PGA account."
      footer={<><Link href="/login">Back to sign in</Link></>}
    >
      <Suspense fallback={<Skeleton lines={4} />}>
        <ResetPasswordForm />
      </Suspense>
    </AuthLayout>
  );
}
