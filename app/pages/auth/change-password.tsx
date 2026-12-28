'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { setNewPassword } from '@/lib/APIs/auth/set-new-password/route';
import { getDashboardUrlWithToken } from '@/lib/utils/dashboard-url';
import { getAuthToken, getRefreshToken } from '@/lib/api/client';
import { useSignCopy } from '@/app/sign/copy';
import Frame, { Field, Secret } from '@/app/sign/Frame';

/**
 * Forced first-login password change.
 *
 * Reached only when knockout's /user/auth/login flow detects
 * `mustChangePassword=true` in the login response (set by the backend
 * for any Customer with isPasswordChanged=false. i.e. team members
 * who signed in with the temp password from their invitation email).
 *
 * Skips the dashboard hand-off entirely until the new password lands,
 * so the user never sees a flash of UI they can't fully use.
 *
 * POSTs to /api/remote/auth/set-new-password. same endpoint the
 * forgot-password / reset flow uses. The endpoint doesn't actually
 * read the `code` field server-side for this path, but the request
 * shape still includes it because the API helper requires it.
 */
export default function ChangePasswordPage() {
  const c = useSignCopy(), [shown, setShown] = useState(false);
  const router = useRouter();
  const params = useSearchParams();
  const email = (params?.get('email') || '').trim().toLowerCase();
  const customerType = params?.get('customerType') || '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // If the user lands here without an email param (refresh / direct
  // URL) they have no session context to change a password against,
  // so send them back to login.
  useEffect(() => {
    if (!email) router.replace('/user/auth/login');
  }, [email, router]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    // Same rule the server enforces (letter + digit + symbol), so the
    // screen cannot promise less than the backend requires.
    if (!/^(?=.*[A-Za-z])(?=.*\d)(?=.*[@!#$%^&*=+]).{8,}$/.test(password || '')) {
      setError('Use at least 8 characters, including a letter, a number and one of @!#$%^&*=+');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      // No reset code here: this is the forced first change, and the proof
      // is the session the user just signed in with. `authenticated` makes
      // the helper actually send it — the backend resolves the account from
      // that session and will not touch any other.
      const resp = await setNewPassword(
        { email, password, newPassword: password, confirmPassword: confirm },
        { authenticated: true },
      );
      // Backend convention: { action: 1, message } on success.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data: any = resp.data;
      if (!resp.success || data?.action === 0) {
        throw new Error(data?.message || resp.error || 'Password change failed');
      }
      // Done. hand off to the dashboard. The HttpOnly session cookie
      // set by login is scoped to .connekyt.com so it travels.
      const token = getAuthToken() ?? undefined;
      const refresh = getRefreshToken() ?? undefined;
      const dest = getDashboardUrlWithToken(customerType, token, refresh);
      window.location.href = dest || '/';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password change failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Frame pic="code" say={c.sayKey}>
      <h1>{c.firstTitle}</h1><p>{c.firstLine(email)}</p>
      <form onSubmit={onSubmit}>
        <Field id="cp-new" label={c.newPass} note={c.needs}><Secret id="cp-new" auto="new-password" value={password} onChange={setPassword} shown={shown} onShow={setShown} words={c} /></Field>
        <Field id="cp-again" label={c.again}><Secret id="cp-again" auto="new-password" value={confirm} onChange={setConfirm} shown={shown} onShow={setShown} words={c} /></Field>
        {error && <p className="si-bad" role="alert">{error}</p>}
        <button type="submit" className="ln-btn ln-btn-pink" disabled={busy}>{busy ? c.saving : c.saveIt}</button>
      </form>
      <p className="si-end">{c.wrongPerson} <Link href="/user/auth/login">{c.other}</Link></p>
    </Frame>
  );
}
