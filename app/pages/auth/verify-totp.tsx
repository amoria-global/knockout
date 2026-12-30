'use client';
import React, { useState, useRef, useEffect, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { verifyTotp, verifyEmailCode, sendEmailCode } from '@/lib/APIs/auth/verify-totp/route';
import OtpInput from '@/app/components/OtpInput';
import {
  attemptsText,
  formatCountdown,
  localDeadline,
  lockText,
  OTP_LENGTH,
  refusalFrom,
  secondsLeft,
  sentFromResponse,
  type CodeRefusal,
} from '@/lib/otp';
import { readChallenge, type TwoFactorMethod } from '@/lib/utils/two-factor-url';
import { useToast } from '@/lib/notifications/ToastProvider';
import { getRefreshToken } from '@/lib/api/client';
import { useAuth } from '@/app/providers/AuthProvider';
import { isCollaboratorType, workspaceDestination } from '@/lib/utils/workspace-entry';
import PostLoginModal from '@/app/components/PostLoginModal';
import { getDashboardUrlWithToken } from '@/lib/utils/dashboard-url';
import { readPostAuthDestination, goToPostAuthDestination } from '@/lib/utils/post-auth-destination';
import { useNight } from '@/app/booking/night';
import { useSignCopy } from '@/app/sign/copy';
import { useWords } from '@/app/sign/words';
import Frame from '@/app/sign/Frame';

/** Whole seconds left until a deadline, re-rendering once a second while it runs. */
function useCountdown(deadlineMs: number | null): number {
  const [, tick] = useState(0);
  useEffect(() => {
    if (deadlineMs == null) return;
    const id = setInterval(() => {
      tick((n) => n + 1);
      if (Date.now() >= deadlineMs) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [deadlineMs]);
  return secondsLeft(deadlineMs);
}

/**
 * Second step of sign-in. The server decides everything: this page sends the code and shows what
 * comes back (tries left, a lock with its time, a resend wait). Timers run off the server's
 * timestamps, never the device clock alone, and no code is ever checked in the browser.
 */
function VerifyTotpContent(): React.JSX.Element {
  const c = useSignCopy(), w = useWords(), night = useNight();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { success: showSuccess, error: showError, warning: showWarning, isOnline } = useToast();
  const { login: loginUser } = useAuth();

  const challenge = readChallenge((k) => searchParams.get(k));
  const canVerify = !!(challenge.challengeId || challenge.customerId);
  const [method, setMethod] = useState<TwoFactorMethod>(challenge.defaultMethod);
  const [maskedEmail, setMaskedEmail] = useState(challenge.maskedEmail);
  const [code, setCode] = useState('');
  const [refusal, setRefusal] = useState<CodeRefusal | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [sending, setSending] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  // The server locks each method on its own, so a lock on one must not block the other.
  const [locks, setLocks] = useState<Partial<Record<TwoFactorMethod, number>>>({});
  const lockedUntil = locks[method] ?? null;
  const [resendAt, setResendAt] = useState<number | null>(null);
  const submitting = useRef(false);
  const asked = useRef(false);

  const lockSeconds = useCountdown(lockedUntil);
  const resendSeconds = useCountdown(resendAt);
  const locked = lockSeconds > 0;

  // PostLoginModal state
  const [showPostLoginModal, setShowPostLoginModal] = useState(false);
  const [loggedInUserName, setLoggedInUserName] = useState('');
  const [loggedInUserType, setLoggedInUserType] = useState<string | undefined>(undefined);
  const storedTokenRef = useRef<string>('');
  const storedRefreshTokenRef = useRef<string>('');

  const refuse = useCallback((r: CodeRefusal) => {
    if (r.errorCode === 'SESSION_EXPIRED') {
      showWarning('Your sign-in session ended. Please sign in again.');
      router.replace('/user/auth/login');
      return;
    }
    setRefusal(r);
    if (r.retryAfterSeconds) {
      const until = Date.now() + r.retryAfterSeconds * 1000;
      if (r.errorCode === 'LOCKED') setLocks((l) => ({ ...l, [method]: until }));
      else setResendAt(until);
    }
  }, [router, showWarning, method]);

  const sendEmail = useCallback(async () => {
    if (!challenge.challengeId || sending) return;
    setSending(true);
    setRefusal(null);
    try {
      const out = sentFromResponse(await sendEmailCode(challenge.challengeId), 'We could not send a code. Try again.');
      if ('sent' in out) {
        // Measured on the server clock, so a device with the wrong time still counts right.
        setResendAt(localDeadline(out.sent.resendAvailableAt, out.sent.serverTime, Date.now()));
        if (out.sent.maskedEmail) setMaskedEmail(out.sent.maskedEmail);
      } else {
        refuse(out.refused);
      }
    } catch {
      setRefusal({ message: 'We could not send a code. Try again.', errorCode: 'UNKNOWN' });
    } finally {
      setSending(false);
    }
  }, [challenge.challengeId, sending, refuse]);

  // Landing on the email method asks for its code once.
  useEffect(() => {
    if (method === 'EMAIL' && !asked.current) {
      asked.current = true;
      void sendEmail();
    }
  }, [method, sendEmail]);

  const doVerify = useCallback(async (typed: string) => {
    if (!canVerify || submitting.current || locked || showPostLoginModal || typed.length !== OTP_LENGTH) return;

    if (!isOnline) {
      showWarning(w.t.offline);
      return;
    }

    submitting.current = true;
    setRefusal(null);
    setLoading(true);

    try {
      const send = method === 'EMAIL' ? verifyEmailCode : verifyTotp;
      const response = await send({ challengeId: challenge.challengeId, customerId: challenge.customerId, code: typed });

      if (response.success && response.data?.token) {
        const data = response.data;
        const token = data.token as string;
        const customerType = data.customerType || '';
        const userData = {
          id: data.customerId || challenge.customerId,
          firstName: data.firstName || '',
          lastName: data.lastName || '',
          email: data.email || '',
          phone: data.phone || '',
          customerId: data.customerId || challenge.customerId,
          customerType,
        };
        setDone(true);
        loginUser(userData, token);

        // Store for modal handlers
        storedTokenRef.current = token;
        storedRefreshTokenRef.current = getRefreshToken() || '';
        setLoggedInUserName(userData.firstName || 'User');
        setLoggedInUserType(customerType);

        showSuccess('Verified successfully!');
        // A collaborator login only opens workspaces: straight in, or to the picker when there are several.
        if (isCollaboratorType(customerType)) {
          const dest = workspaceDestination((data as { workspaces?: Array<{ workspaceId: string }> }).workspaces);
          if (dest.startsWith('http')) window.location.href = dest; else router.push(dest);
          return;
        }
        if (readPostAuthDestination()) { setTimeout(() => goToPostAuthDestination(), 300); }
        else { setShowPostLoginModal(true); }
      } else {
        setCode('');
        setShakeKey((k) => k + 1);
        const body = (response.data ?? {}) as { message?: string };
        refuse(refusalFrom({ ...body, message: body.message || response.error }, 'Invalid code. Please try again.'));
      }
    } catch (err) {
      setCode('');
      setShakeKey((k) => k + 1);
      setRefusal({ message: err instanceof Error ? err.message : 'An error occurred. Please try again.', errorCode: 'UNKNOWN' });
      showError('An error occurred. Please try again.');
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }, [canVerify, locked, showPostLoginModal, isOnline, showWarning, showError, showSuccess, loginUser, method, challenge.challengeId, challenge.customerId, refuse]);

  const switchMethod = (next: TwoFactorMethod) => {
    setMethod(next);
    setCode('');
    setRefusal(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void doVerify(code);
  };

  const error = !canVerify
    ? 'Invalid verification link. Please log in again.'
    : locked
      ? lockText(lockSeconds)
      : refusal?.message;
  const hint = !locked && refusal ? attemptsText(refusal.attemptsLeft) : undefined;

  // PostLoginModal handlers
  const handleGoToDashboard = () => {
    setShowPostLoginModal(false);
    const dashboardUrl = getDashboardUrlWithToken(loggedInUserType, storedTokenRef.current || undefined, storedRefreshTokenRef.current || undefined);
    // In the same tab, as everywhere else: the dashboard is the next room of the same house.
    if (dashboardUrl && storedTokenRef.current) window.location.href = dashboardUrl;
    else router.push('/user/photographers');
  };

  const handleKeepExploring = () => {
    setShowPostLoginModal(false);
    router.push('/user/photographers');
  };

  const blocked = loading || locked || !canVerify || code.length !== OTP_LENGTH;

  return (
    <Frame make={{ kind: 'face', done: done ? 4 : 0, sharp: done ? 1 : code.length / OTP_LENGTH }} say={w.sayFace} shake={shakeKey}>
      <h1>{c.twoTitle}</h1><p>{method === 'EMAIL' ? c.twoEmail(maskedEmail ?? c.yourEmail) : c.twoApp}</p>
      {challenge.methods.length > 1 && (
        <div role="tablist" aria-label={c.twoWays} className="ln-chips" style={{ marginTop: 20 }}>
          {challenge.methods.map((m) => <button key={m} type="button" role="tab" className="ln-chip" aria-selected={method === m} onClick={() => switchMethod(m)} disabled={loading}>{m === 'EMAIL' ? c.byEmail : c.byApp}</button>)}
        </div>
      )}
      <form onSubmit={handleSubmit}>
        <OtpInput id="signin-code" label={c.code} value={code} onChange={setCode} onComplete={doVerify} error={error} hint={hint} busy={loading} success={done} disabled={locked || !canVerify} shakeKey={shakeKey} accent={night ? '#9cc2ff' : '#083A85'} colors={night ? { border: '#435576', bg: '#162136', text: '#eef3fb', muted: '#b4c0d4' } : { border: '#bcc8d8', bg: '#fff', text: '#14181f', muted: '#414b5a' }} />
        <button type="submit" className="ln-btn ln-btn-pink" disabled={blocked}>{loading ? c.checking : c.check}</button>
      </form>
      {method === 'EMAIL' && <p className="si-end"><button type="button" className="ln-text" onClick={sendEmail} disabled={resendSeconds > 0 || sending || locked}>{resendSeconds > 0 ? c.resendIn(formatCountdown(resendSeconds)) : c.resend}</button></p>}
      <p className="si-end"><Link href="/user/auth/login">{c.back}</Link></p>
      <PostLoginModal isOpen={showPostLoginModal} userName={loggedInUserName} customerType={loggedInUserType} onKeepExploring={handleKeepExploring} onGoToDashboard={handleGoToDashboard} />
    </Frame>
  );
}

export default function VerifyTotpPage(): React.JSX.Element {
  return (
    <Suspense fallback={<div className="ln" style={{ minHeight: '100svh' }} />}><VerifyTotpContent /></Suspense>
  );
}
