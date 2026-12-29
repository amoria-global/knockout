'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { forgotPassword } from '@/lib/APIs/auth/forgot-password/route';
import { verifyRecoveryCode } from '@/lib/APIs/auth/verify-recovery-code/route';
import { recoveryIdentifierKind } from '@/lib/auth/recoveryIdentifier';
import { useToast } from '@/lib/notifications/ToastProvider';
import { useSignCopy } from '@/app/sign/copy';
import { useWords } from '@/app/sign/words';
import { ToMail } from '@/app/sign/Parts';
import Frame, { Field } from '@/app/sign/Frame';

export default function ForgotPasswordPage(): React.JSX.Element {
  const { success: showSuccess, error: showError, warning: showWarning, isOnline } = useToast();
  const c = useSignCopy(), w = useWords();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  // An account with no email is sent a code by SMS, not a link: say so, and take the code here.
  const [sentBy, setSentBy] = useState<'email' | 'phone'>('email');
  const [code, setCode] = useState('');
  const router = useRouter();

  const isDisabled = !email;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isOnline) { showWarning(w.t.offline); return; }
    const kind = recoveryIdentifierKind(email);
    if (kind === 'invalid') { const msg = 'Enter a valid email or phone number.'; setError(msg); showError(msg); return; }
    if (!isDisabled) {
      setLoading(true);
      try {
        const response = await forgotPassword({ email: email.trim() });
        if (response.success) {
          setSentBy(kind);
          setSent(true);
          showSuccess(kind === 'phone' ? 'Code sent! Check your messages.' : 'Reset link sent! Check your email.');
        } else {
          const msg = response.error || 'Failed to send reset link.';
          setError(msg); showError(msg);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'An error occurred.';
        setError(msg); showError(msg);
      } finally { setLoading(false); }
    }
  };

  const handleResend = async () => {
    setLoading(true);
    try {
      const response = await forgotPassword({ email: email.trim() });
      if (response.success) showSuccess(sentBy === 'phone' ? 'Code sent again!' : 'Reset link resent!');
      else { const msg = response.error || 'Failed to resend.'; showError(msg); }
    } catch { showError('Failed to resend.'); }
    finally { setLoading(false); }
  };

  // The SMS code is swapped for a reset token, and the reset page takes it from there.
  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isOnline) { showWarning(w.t.offline); return; }
    if (!code.trim()) return;
    setLoading(true);
    try {
      const response = await verifyRecoveryCode({ identifier: email.trim(), code: code.trim() });
      const token = response.data?.code;
      if (response.success && token) {
        router.push(`/user/auth/resetpswd?token=${encodeURIComponent(token)}`);
      } else {
        const msg = response.error || 'That code is invalid or has expired.';
        setError(msg); showError(msg);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'An error occurred.';
      setError(msg); showError(msg);
    } finally { setLoading(false); }
  };

  return (
    <Frame make={{ kind: 'key', done: sent ? 1 : 0 }} say={w.sayKey}>
      <h1>{!sent ? c.lost : sentBy === 'phone' ? c.lookPhone : c.lookMail}</h1><p>{!sent ? c.lostLine : sentBy === 'phone' ? c.smsSent(email) : c.mailSent(email)}</p>
      {!sent ? (
        <form onSubmit={handleSubmit}>
          <Field id="fpEmail" label={c.emailOrPhone}><input type="text" id="fpEmail" autoComplete="username" inputMode="email" autoCapitalize="none" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          {error && <p className="si-bad" role="alert">{error}</p>}
          <button type="submit" className="ln-btn ln-btn-pink" disabled={isDisabled || loading}>{loading ? c.sending : c.sendIt}</button>
        </form>
      ) : (
        <>
          {sentBy === 'phone' && (
            <form onSubmit={handleVerifyCode}>
              <Field id="fpCode" label={c.smsCode}><input type="text" id="fpCode" inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value)} /></Field>
              {error && <p className="si-bad" role="alert">{error}</p>}
              <button type="submit" className="ln-btn ln-btn-pink" disabled={!code.trim() || loading}>{loading ? c.checking : c.goOn}</button>
            </form>
          )}
          {sentBy === 'email' && <ToMail email={email} />}
          <p className="si-end"><button type="button" className="ln-text" onClick={handleResend} disabled={loading}>{loading ? c.sending : c.sendAgain}</button></p>
        </>
      )}
      <p className="si-end"><Link href="/user/auth/login">{c.back}</Link></p>
    </Frame>
  );
}
