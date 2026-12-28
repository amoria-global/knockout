'use client';
import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { setNewPassword as setNewPasswordAPI } from '@/lib/APIs/auth/set-new-password/route';
import { validateResetToken } from '@/lib/APIs/auth/validate-token/route';
import { useToast } from '@/lib/notifications/ToastProvider';
import { useSignCopy } from '@/app/sign/copy';
import Frame, { Field, Secret } from '@/app/sign/Frame';

// Component that uses useSearchParams - needs to be wrapped in Suspense
function ResetPasswordContent(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { success: showSuccess, error: showError, warning: showWarning, isOnline } = useToast();
  const emailFromQuery = searchParams.get('email') || '';
  // set-new-password endpoint uses 'code' (from forgot-password email)
  const codeFromQuery = searchParams.get('code') || searchParams.get('token') || '';

  const c = useSignCopy();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  /**
   * The page used to render the form — and claim "Your identity has been
   * verified" — unconditionally, with no token check at all. A visitor with an
   * expired link, or none, composed a whole new password before finding out on
   * submit. Nothing may be claimed or rendered until the backend confirms.
   */
  const [tokenState, setTokenState] = useState<'checking' | 'valid' | 'invalid'>('checking');

  useEffect(() => {
    let cancelled = false;
    if (!codeFromQuery) {
      setTokenState('invalid');
      return;
    }
    (async () => {
      try {
        const res = await validateResetToken(codeFromQuery);
        if (!cancelled) setTokenState(res.success ? 'valid' : 'invalid');
      } catch {
        // Treat an unreachable backend as unverified: claiming verification we
        // could not obtain is the bug being fixed.
        if (!cancelled) setTokenState('invalid');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [codeFromQuery]);

  const isDisabled = !newPassword || !confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Check online status
    if (!isOnline) {
      showWarning('You are offline. Please check your internet connection.');
      return;
    }

    if (!isDisabled) {
      // Validate passwords match
      if (newPassword !== confirmPassword) {
        const errMsg = 'Passwords do not match';
        setError(errMsg);
        showError(errMsg);
        return;
      }

      // Mirror the server's policy so nobody is rejected by a rule this
      // screen never mentioned: 8+ characters, a letter, a digit and one
      // symbol. Signup already states and enforces the same thing.
      if (!/^(?=.*[A-Za-z])(?=.*\d)(?=.*[@!#$%^&*=+]).{8,}$/.test(newPassword)) {
        const errMsg =
          'Use at least 8 characters, including a letter, a number and one of @!#$%^&*=+';
        setError(errMsg);
        showError(errMsg);
        return;
      }

      setLoading(true);

      try {
        const passwordData = {
          email: emailFromQuery,
          code: codeFromQuery, // Backend expects 'code'
          password: newPassword, // Backend requires 'password'
          newPassword: newPassword, // Backend also requires 'newPassword'
          confirmPassword: confirmPassword, // Backend requires confirmPassword
        };
        const response = await setNewPasswordAPI(passwordData);

        if (response.success) {
          // Show success message
          setSuccess(true);
          showSuccess('Password reset successful!');

          /**
           * Desktop users want the redirect. A user who arrived here by tapping
           * the reset link in the Connekyt mobile app does NOT: dropping them on
           * the web login is a dead end when their session lives in the app. For
           * them we hold on the success screen and offer a way back instead.
           */
          const onMobileBrowser =
            typeof navigator !== 'undefined' &&
            /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
          if (!onMobileBrowser) {
            setTimeout(() => {
              router.push('/user/auth/login');
            }, 2000);
          }
        } else {
          const errorMessage = response.error || 'Password reset failed. Please try again.';
          setError(errorMessage);
          showError(errorMessage);
        }
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred. Please try again.';
        setError(errorMessage);
        showError(errorMessage);
      } finally {
        setLoading(false);
      }
    }
  };

  // Claims nothing until the server has said that the link is good.
  if (tokenState === 'checking') return <Frame pic="code" say={c.sayKey}><h1>{c.newTitle}</h1><p role="status">{c.linkCheck}</p></Frame>;
  // The form is not shown: there would be nothing valid to send it with.
  if (tokenState === 'invalid') return <Frame pic="code" say={c.sayKey}><h1>{c.linkOld}</h1><p>{c.linkOldLine}</p><p className="si-end"><Link className="ln-btn ln-btn-pink" href="/user/auth/forgotpswd">{c.linkNew}</Link></p><p className="si-end"><Link href="/user/auth/login">{c.back}</Link></p></Frame>;
  // Somebody who came from the app goes back there; if it is not installed nothing opens, so the way to log in here stays.
  if (success) return <Frame pic="login" say={c.sayLogin}><h1>{c.changed}</h1><p role="status">{c.changedLine}</p><p className="si-end" style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}><Link className="ln-btn ln-btn-pink" href="/user/auth/login">{c.login}</Link><a className="ln-btn ln-btn-line" href="connekt://login">{c.toApp}</a></p></Frame>;

  return (
    <Frame pic="code" say={c.sayKey}>
      <h1>{c.newTitle}</h1>
      <form onSubmit={handleSubmit}>
        <Field id="newPassword" label={c.newPass} note={c.needs}><Secret id="newPassword" auto="new-password" value={newPassword} onChange={setNewPassword} shown={showPassword} onShow={setShowPassword} words={c} /></Field>
        <Field id="confirmPassword" label={c.again}><Secret id="confirmPassword" auto="new-password" value={confirmPassword} onChange={setConfirmPassword} shown={showConfirmPassword} onShow={setShowConfirmPassword} words={c} />{confirmPassword.length > 0 && <p className={confirmPassword === newPassword ? 'si-ok' : 'si-wrong'}>{confirmPassword === newPassword ? c.match : c.noMatch}</p>}</Field>
        {error && <p className="si-bad" role="alert">{error}</p>}
        <button type="submit" className="ln-btn ln-btn-pink" disabled={isDisabled || loading}>{loading ? c.saving : c.saveIt}</button>
      </form>
      <p className="si-end"><Link href="/user/auth/login">{c.back}</Link> &nbsp; <Link href="/user/help-center">{c.help}</Link></p>
    </Frame>
  );
}

// Main page component with Suspense boundary
export default function ResetPasswordPage(): React.JSX.Element {
  return (
    <Suspense fallback={<div className="ln" style={{ minHeight: '100svh' }} />}><ResetPasswordContent /></Suspense>
  );
}

export { ResetPasswordPage };
