'use client';
import React, { useState, useRef, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import { verifyOtp } from '@/lib/APIs/auth/verify-otp/route';
import OtpInput from '@/app/components/OtpInput';
import { useCountdown } from '@/lib/useCountdown';
import { attemptsText, formatCountdown, localDeadline, lockText, OTP_LENGTH, refusalFrom, sentFromResponse, type CodeRefusal } from '@/lib/otp';
import { resendOtp } from '@/lib/APIs/auth/resend-otp/route';
import { useToast } from '@/lib/notifications/ToastProvider';
import { getAuthToken, getRefreshToken, setAuthToken } from '@/lib/api/client';
import { getDashboardUrlWithToken } from '@/lib/utils/dashboard-url';
import { goToPostAuthDestination, readPostAuthDestination } from '@/lib/utils/post-auth-destination';
import { readOtpHandoff, scrubOtpUrl } from '@/lib/utils/otp-handoff';
import { getJourney, wantsStudio } from '@/lib/photographer/journey';
import { persistPhotographerProfile } from '@/lib/photographer/persist-profile';
import { useNight } from '@/app/booking/night';
import { useSignCopy } from '@/app/sign/copy';
import { useWords } from '@/app/sign/words';
import { BackToApp, ToMail } from '@/app/sign/Parts';
import Yours, { kindOf } from '@/app/sign/Yours';
import Frame, { Pen } from '@/app/sign/Frame';

const PhotographerOnboarding = dynamic(() => import('@/app/components/PhotographerOnboarding'), { ssr: false });

// Component that uses useSearchParams - needs to be wrapped in Suspense
function VerifyOtpContent(): React.JSX.Element {
  const c = useSignCopy(), w = useWords(), night = useNight();
  const searchParams = useSearchParams();
  const { success: showSuccess, error: showError, warning: showWarning, isOnline } = useToast();

  const applicantIdFromQuery = searchParams.get('applicantId');
  // The identity record now arrives out of band (sessionStorage keyed by
  // applicantId) rather than in the query string. The query is still read as
  // a fallback so links minted before that change keep working, and any
  // personal params that do arrive are scrubbed from the address bar below.
  const handoffRef = useRef(
    readOtpHandoff(applicantIdFromQuery || '', {
      email: searchParams.get('email') || undefined,
      customerType: searchParams.get('customerType') || undefined,
      firstName: searchParams.get('firstName') || undefined,
      lastName: searchParams.get('lastName') || undefined,
      phone: searchParams.get('phone') || undefined,
    }),
  );
  const emailFromQuery = handoffRef.current.email || null;
  const [applicantId, setApplicantId] = useState(applicantIdFromQuery || '');
  const [email, setEmail] = useState(emailFromQuery || '');

  useEffect(() => {
    scrubOtpUrl();
  }, []);

  // If the signup was launched FROM the mobile app, it passes a custom-scheme
  // deep link (e.g. connekt://auth-callback or exp://…) as `redirect`. After
  // verification we bounce back into the app via that link — carrying the
  // freshly minted session so the app can log the user straight in — instead
  // of redirecting to the web dashboard.
  const redirectParam = searchParams.get('redirect') || '';
  // Loopback HTTP redirects (http://127.0.0.1:<port>/…, RFC 8252 §7.3) are
  // also app hand-backs: Connekt Studio listens locally because Chrome on
  // Windows silently drops custom-scheme navigations. Only literal loopback
  // hosts pass the http exception, so this stays closed to open redirects.
  const isLoopbackRedirect =
    !!redirectParam && /^http:\/\/(127\.0\.0\.1|\[::1\]|localhost)(:\d+)?\//i.test(redirectParam);
  const appRedirect =
    redirectParam && (isLoopbackRedirect || (!/^https?:\/\//i.test(redirectParam) && !redirectParam.startsWith('/')))
      ? redirectParam
      : '';
  const verifiedDataRef = useRef<{
    token?: string; refreshToken?: string; customerId?: string; email?: string;
    firstName?: string; lastName?: string; phone?: string; customerType?: string;
  } | null>(null);

  const returnToApp = (token: string | undefined, status: 'success' | 'registered') => {
    const d = verifiedDataRef.current || {};
    const sep = appRedirect.includes('?') ? '&' : '?';
    const p = new URLSearchParams();
    p.set('status', status);
    if (token) p.set('token', token);
    const rt = d.refreshToken || getRefreshToken();
    if (rt) p.set('refreshToken', rt);
    if (d.customerId || applicantId) p.set('customerId', String(d.customerId || applicantId));
    const em = d.email || email;
    if (em) p.set('email', String(em));
    // The OTP response doesn't always echo profile fields, so fall back to the
    // values signup threaded through the URL. customerType is critical: without
    // it the app's useRole defaults to 'Client', so a photographer or
    // coordinator would land on the wrong dashboard.
    const firstName = d.firstName || handoffRef.current.firstName || '';
    const lastName = d.lastName || handoffRef.current.lastName || '';
    const phone = d.phone || handoffRef.current.phone || '';
    const customerType = d.customerType || handoffRef.current.customerType || '';
    if (firstName) p.set('firstName', firstName);
    if (lastName) p.set('lastName', lastName);
    if (phone) p.set('phone', phone);
    if (customerType) p.set('customerType', customerType);
    const url = `${appRedirect}${sep}${p.toString()}`;
    setAppHandbackUrl(url); // keep the manual fallback visible if the auto-launch is blocked
    window.location.href = url;
  };
  // Set when a verified session is ready to hand back to a desktop/mobile app.
  // Renders the return-to-app overlay: the button re-fires the redirect with a
  // fresh user gesture, mirroring the login page's fallback.
  const [appHandbackUrl, setAppHandbackUrl] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [refusal, setRefusal] = useState<CodeRefusal | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [resendAt, setResendAt] = useState<number | null>(null);
  const [resending, setResending] = useState(false);
  const submitting = useRef(false);
  const lockSeconds = useCountdown(lockedUntil);
  const resendSeconds = useCountdown(resendAt);
  const locked = lockSeconds > 0;
  const [success, setSuccess] = useState(false);
  // Nobody is waiting for them anywhere, so they choose where to go first.
  const [opened, setOpened] = useState(false);
  const [loading, setLoading] = useState(false);

  // Post-OTP profile-completion gate. After a photographer verifies, if
  // their profile isn't 100% (everything except KYC) the SAME onboarding
  // wizard opens here as a blocking modal before any dashboard redirect.
  const [showCompletionWizard, setShowCompletionWizard] = useState(false);
  const [completionCtx, setCompletionCtx] = useState<{
    firstName: string; lastName: string; phone: string;
  } | null>(null);
  const [dashboardUrl, setDashboardUrl] = useState('');

  /**
   * Hand off to the cross-app dashboard.
   *
   * This used to navigate to `${base}/?token=<JWT>&refreshToken=<JWT>`. A
   * token in a query string lands in browser history, in the Referer of
   * anything the next page requests, and in access logs, and a refresh
   * token in particular is an account-takeover primitive rather than merely
   * personal data.
   *
   * It is also unnecessary: the backend issues the JWT as an HttpOnly
   * cookie scoped to `.connekyt.com`, which travels on its own to
   * dashboard.connekyt.com. `getDashboardUrlWithToken` documents exactly
   * that and drops any token handed to it; the `user` role below and the
   * change-password screen already go through it.
   */
  const goToDashboard = () => {
    // A shared link (e.g. a collaboration invite) the visitor was sent here to unlock.
    if (goToPostAuthDestination()) return;
    const d = verifiedDataRef.current || {};
    const ct = d.customerType || handoffRef.current.customerType || '';
    window.location.href = getDashboardUrlWithToken(ct) || '/user/photographers';
  };

  // Create refs for each input box

  // Update state when query params change
  useEffect(() => {
    if (applicantIdFromQuery) setApplicantId(applicantIdFromQuery);
    if (emailFromQuery) setEmail(emailFromQuery);
  }, [applicantIdFromQuery, emailFromQuery]);

  // Show error if no applicantId
  useEffect(() => {
    if (!applicantId) {
      setError('Invalid verification link. Please sign up again.');
    }
  }, [applicantId]);

  const isDisabled = otp.length !== OTP_LENGTH || !applicantId || locked;

  // A refused check or send: show the server's words, its tries left, and hold the lock or the resend wait.
  const refuse = (r: CodeRefusal) => {
    setRefusal(r);
    if (r.retryAfterSeconds) {
      const until = Date.now() + r.retryAfterSeconds * 1000;
      if (r.errorCode === 'LOCKED') setLockedUntil(until);
      else setResendAt(until);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submit(otp);
  };

  const submit = async (code: string) => {
    if (submitting.current || locked || code.length !== OTP_LENGTH || !applicantId) return;
    setError('');
    setRefusal(null);

    // Check online status
    if (!isOnline) {
      showWarning(w.t.offline);
      return;
    }

    {
      submitting.current = true;
      setLoading(true);
      const otpCode = code;

      try {
        // Use customerId as expected by backend
        const response = await verifyOtp({ customerId: applicantId, otp: otpCode });

        if (response.success) {
          const d = response.data;
          const token = d?.token || getAuthToken() || undefined;
          verifiedDataRef.current = { ...(d || {}), token };

          // Whoever left the studio before the end may finish it here, and may also leave it again: the answers are kept.
          const ct = String(d?.customerType || '');
          const isPhotographer = ct.toLowerCase() === 'photographer';
          const pct = typeof d?.profileCompletionPercentage === 'number'
            ? d.profileCompletionPercentage : 100;
          if (isPhotographer && pct < 100 && token) setAuthToken(token);
          if (isPhotographer && pct < 100 && token && wantsStudio(await getJourney())) {
            setDashboardUrl(token);
            setCompletionCtx({
              firstName: d?.firstName || '',
              lastName: d?.lastName || '',
              phone: d?.phone || '',
            });
            setShowCompletionWizard(true);
            setLoading(false);
            return;
          }

          setSuccess(true);
          // Launched from the mobile app → hand the session back to it.
          if (appRedirect) {
            showSuccess(
              token
                ? 'Account verified! Returning to the app…'
                : 'Account verified! Open the app to sign in.',
            );
            setTimeout(() => returnToApp(token, token ? 'success' : 'registered'), 1500);
            return;
          }
          if (token) {
            const kind = kindOf(ct || handoffRef.current.customerType);
            if (kind === 'Viewer') { setTimeout(() => { window.location.href = readPostAuthDestination() || '/user/events'; }, 1600); return; }
            if ((kind === 'Client' || kind === 'Coordinator') && !readPostAuthDestination()) { setOpened(true); return; }
            setTimeout(() => goToDashboard(), 2000);
          } else {
            // No token - redirect to login so user can authenticate
            showSuccess('Account verified! Please log in to continue.');
            setTimeout(() => {
              window.location.href = '/user/auth/login';
            }, 2000);
          }
        } else {
          // Wrong, expired or locked: the server's attempts left and wait come with the answer.
          const body = (response.data ?? {}) as { message?: string };
          setOtp('');
          setShakeKey((k) => k + 1);
          refuse(refusalFrom({ ...body, message: body.message || response.error }, 'Invalid OTP. Please try again.'));
        }
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred. Please try again.';
        setError(errorMessage);
        showError(errorMessage);
      } finally {
        submitting.current = false;
        setLoading(false);
      }
    }
  };

  const handleResendOtp = async () => {
    if (resending || resendSeconds > 0 || locked) return;
    setError('');
    setRefusal(null);
    setOtp('');

    // Check online status
    if (!isOnline) {
      showWarning(w.t.offline);
      return;
    }

    setResending(true);
    try {
      const response = await resendOtp({ customerId: applicantId });

      if (response.success) {
        const out = sentFromResponse(response, '');
        // Measured on the server clock; an older backend sends no timers, so fall back to its 3 minute gap.
        setResendAt('sent' in out ? localDeadline(out.sent.resendAvailableAt, out.sent.serverTime, Date.now()) : Date.now() + 180_000);
        showSuccess('Verification code sent successfully!');
      } else {
        const body = (response.data ?? {}) as { message?: string };
        refuse(refusalFrom({ ...body, message: body.message || response.error }, 'Failed to resend code. Please try again.'));
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to resend code. Please try again.';
      setError(errorMessage);
      showError(errorMessage);
    } finally {
      setResending(false);
    }
  };

  const kind = kindOf(handoffRef.current.customerType || verifiedDataRef.current?.customerType), name = [handoffRef.current.firstName || verifiedDataRef.current?.firstName, handoffRef.current.lastName || verifiedDataRef.current?.lastName].filter(Boolean).join(' ');
  const say = (w.say[kind] ?? [w.sayFace, w.sayFace, w.sayFace, w.sayFace]);
  if (success && opened && (kind === 'Client' || kind === 'Coordinator')) return <Yours kind={kind} name={name} />;
  if (success) return <><Frame make={{ kind, done: 4, name, sharp: 1 }} say={say[3]}><h1><Pen text={(w.yours[kind] ?? w.yours.Viewer)[0]} /></h1><p role="status">{c.doneLine}</p></Frame><div className="ln si-extra"><BackToApp url={appHandbackUrl} /></div></>;

  // Post-verification completion gate - blocking. Closing it does NOT
  // bypass (no dashboard); the profile is saved server-side incrementally.
  if (showCompletionWizard && completionCtx) {
    return (
      <PhotographerOnboarding
        isOpen={true}
        onClose={() => { setShowCompletionWizard(false); setSuccess(true); if (appRedirect) returnToApp(dashboardUrl, 'success'); else if (dashboardUrl) goToDashboard(); }}
        onFinalize={async (payload) => {
          await persistPhotographerProfile(payload, completionCtx);
        }}
        onComplete={() => {
          setShowCompletionWizard(false);
          setSuccess(true);
          if (appRedirect) {
            showSuccess('Profile complete! Returning to the app…');
            setTimeout(() => returnToApp(dashboardUrl, 'success'), 1500);
            return;
          }
          setTimeout(() => {
            // dashboardUrl holds the session token, not a URL: here it is
            // simply the "do we have a session" flag. Without one, log in.
            if (dashboardUrl) goToDashboard();
            else window.location.href = '/user/auth/login';
          }, 1500);
        }}
        firstName={completionCtx.firstName}
        lastName={completionCtx.lastName}
        phone={completionCtx.phone}
        prefillFromServer
        serverSync
      />
    );
  }

  return (
    <Frame make={{ kind, done: 3, name, sharp: otp.length / OTP_LENGTH }} say={kind === 'face' ? w.sayFace : c.sayCode} shake={shakeKey}>
      <h1><Pen text={w.seat.code} /></h1><p>{email ? <>{c.codeSent} <b>{email}</b>.</> : c.codeSentPlain}</p>
      {error && <p className="si-bad" role="alert">{error}</p>}
      <form onSubmit={handleSubmit}>
        {/* One real field drawn as six boxes: autofill, paste and screen readers see one code */}
        <OtpInput id="signup-code" label={c.code} value={otp} onChange={(v) => { setOtp(v); if (refusal) setRefusal(null); }} onComplete={(v) => { void submit(v); }}
          error={locked ? lockText(lockSeconds) : refusal?.message} hint={!locked && refusal ? attemptsText(refusal.attemptsLeft) : undefined} busy={loading} disabled={locked || !applicantId} shakeKey={shakeKey} accent={night ? '#9cc2ff' : '#083A85'} colors={night ? { border: '#435576', bg: '#162136', text: '#eef3fb', muted: '#b4c0d4' } : { border: '#bcc8d8', bg: '#fff', text: '#14181f', muted: '#414b5a' }} />
        <button type="submit" className="ln-btn ln-btn-pink" disabled={isDisabled || loading}>{loading ? c.checking : c.check}</button>
      </form>
      <p className="si-end"><button type="button" className="ln-text" onClick={handleResendOtp} disabled={loading || resending || resendSeconds > 0 || locked || !applicantId}>{resendSeconds > 0 ? c.resendIn(formatCountdown(resendSeconds)) : c.resend}</button></p>
      <ToMail email={email} />
      <p className="si-end">{c.already} <Link href="/user/auth/login">{c.login}</Link></p>
    </Frame>
  );
}

// Main page component with Suspense boundary
export default function VerifyOtpPage(): React.JSX.Element {
  return (
    <Suspense fallback={<div className="ln" style={{ minHeight: '100svh' }} />}><VerifyOtpContent /></Suspense>
  );
}

export { VerifyOtpPage };
