'use client';
import React, { useState, useEffect } from 'react';
import { buildTotpUrl } from '@/lib/utils/two-factor-url';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useGoogleLogin } from '@/app/providers/useGoogleLogin';
import { login } from '@/lib/APIs/auth/login/route';
import { signup } from '@/lib/APIs/auth/signup/route';
import { validatePassword as validatePasswordRemote } from '@/lib/APIs/auth/validate-password/route';
import { checkEmail as checkEmailRemote } from '@/lib/APIs/auth/check-email/route';
import { persistPhotographerProfile } from '@/lib/photographer/persist-profile';
import { googleAuth } from '@/lib/APIs/auth/google/route';
import { appleAuth } from '@/lib/APIs/auth/apple/route';
import AppleSignInButton from '@/app/components/auth/AppleSignInButton';
import { useNight } from '@/app/booking/night';
import { useSignCopy } from '@/app/sign/copy';
import Frame, { Field, GoogleMark, Secret, type Pic } from '@/app/sign/Frame';
import { appleConfigured, forgetFirstHandshake as forgetAppleHandshake, type AppleWebCredential } from '@/lib/auth/apple-js';
import { setAuthToken, getAuthToken, getRefreshToken } from '@/lib/api/client';
import { useToast } from '@/lib/notifications/ToastProvider';
import { useAuth } from '@/app/providers/AuthProvider';
import { isCollaboratorType, workspaceDestination } from '@/lib/utils/workspace-entry';
import PostLoginModal from '@/app/components/PostLoginModal';
import dynamic from 'next/dynamic';

import ReferralCodeField from '@/app/components/ReferralCodeField';
import { inPen } from '@/app/user/photographers/roster';
import { getJourney, wantsStudio } from '@/lib/photographer/journey';
import { usernameProblem } from '@/lib/utils/publicName';
const PhotographerOnboarding = dynamic(() => import('@/app/components/PhotographerOnboarding'), { ssr: false });
import { getDashboardUrlWithToken } from '@/lib/utils/dashboard-url';
import { resolvePostAuthDestination, goToPostAuthDestination } from '@/lib/utils/post-auth-destination';
import { buildVerifyOtpUrl } from '@/lib/utils/otp-handoff';
import { planForInvite, workspaceInviteIdFromUrl, type WorkspaceInvitePreview } from '@/lib/utils/workspace-invite';
import { getWorkspaceInvitePreview } from '@/lib/APIs/public/workspace-invitation/route';
import WorkspaceInviteBanner from '@/app/components/auth/WorkspaceInviteBanner';
import { codeSignInRemembered } from '@/lib/utils/code-signin';
import InternationalPhoneInput, { type PhoneValue } from '@/app/components/phone/InternationalPhoneInput';

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';


/** Google, for logging in and for joining. */
function Google({ label, busyLabel, done, disabled, onSuccess, onError }: { label: string; busyLabel: string; /** Connected already; what is left is on the form. */ done?: string; disabled: boolean; onSuccess: (t: { access_token: string }) => void; onError: () => void }) {
  const [loading, setLoading] = useState(false);
  const open = useGoogleLogin({ onSuccess: (t) => { setLoading(false); onSuccess(t); }, onError: () => { setLoading(false); onError(); } });
  return <button type="button" className="ln-btn ln-btn-line" disabled={disabled || loading || !!done} onClick={() => { setLoading(true); open(); }}><GoogleMark /><span>{done ?? (loading ? busyLabel : label)}</span></button>;
}

// ═══════════════════════════════════════════════════════════════════
// ─── Combined Auth Page with Sliding Animation ───────────────────
// ═══════════════════════════════════════════════════════════════════
export function AuthPage({ initialView = 'login' }: { initialView?: 'login' | 'signup' }): React.JSX.Element {
  const [isLogin, setIsLogin] = useState(initialView === 'login');
  const router = useRouter();
  const searchParams = useSearchParams();
  const c = useSignCopy(), night = useNight();
  const tSignup = useTranslations('auth.signupPage');
  const { success: showSuccess, error: showError, warning: showWarning, info: showInfo, isOnline } = useToast();
  const { login: loginUser, logout: logoutUser } = useAuth();

  // ── User type (needed before toggle handler) ──
  // "User" was merged into Client; old links that still say userType=User
  // open the Client sign-up.
  const rawUserType = searchParams.get('userType') === 'User' ? 'Client' : searchParams.get('userType');
  const allowedSignupTypes = ['Photographer', 'Client', 'Coordinator'];
  const urlUserType = rawUserType && allowedSignupTypes.includes(rawUserType) ? rawUserType : null;
  const [selectedUserType, setSelectedUserType] = useState<string | null>(urlUserType);
  const [showUserTypeModal, setShowUserTypeModal] = useState(!urlUserType && initialView === 'signup');
  const signupUserType = selectedUserType || 'Client';

  // Joining begins with the question who somebody is, unless the link said it.
  useEffect(() => {
    if (!isLogin && !selectedUserType && !urlUserType) {
      setShowUserTypeModal(true);
    }
  }, [isLogin, selectedUserType, urlUserType]);

  // ═══════════════════════════════════════════════════════════════
  // ── LOGIN STATE & HANDLERS ────────────────────────────────────
  // ═══════════════════════════════════════════════════════════════
  const redirectUrl = searchParams.get('redirect');
  // The dashboard sends signed-out visitors here with ?returnUrl=<page they asked for>
  // (a shared collaboration link, for one). Captured once and kept in sessionStorage
  // because the login/signup toggle rewrites the URL and sign-up detours through OTP.
  const returnUrlParam = searchParams.get('returnUrl');
  const [dashboardReturn, setDashboardReturn] = useState<string | null>(null);
  useEffect(() => { setDashboardReturn(resolvePostAuthDestination(returnUrlParam)); }, [returnUrlParam]);

  // A workspace invitation link ("...collaborate?tab=workspace&invite=<id>"). Asked once what the invitation says, so a
  // person with no account lands on sign-up, as a photographer, with the invited address fixed, and the rest of the
  // journey (one-time code, two-factor, sign-in) already carries the link to the dashboard on its own.
  const inviteId = workspaceInviteIdFromUrl(dashboardReturn);
  const [invitePreview, setInvitePreview] = useState<WorkspaceInvitePreview | null>(null);
  useEffect(() => {
    if (!inviteId) { setInvitePreview(null); return; }
    let live = true;
    getWorkspaceInvitePreview(inviteId).then((p) => { if (live) setInvitePreview(p); });
    return () => { live = false; };
  }, [inviteId]);
  const invitePlan = inviteId ? planForInvite(invitePreview, inviteId) : null;
  const inviteRequiresSignup = !!invitePlan?.requireSignup;
  const inviteLocksEmail = !!invitePlan?.lockEmail;
  // When a native app launches sign-in in the browser it passes its callback
  // as `redirect`: either a custom-scheme deep link (connekt://auth-callback,
  // connektstudio://…, exp://…) or a loopback HTTP listener
  // (http://127.0.0.1:<port>/…, RFC 8252 §7.3). Connekt Studio uses loopback
  // because Chrome on Windows silently drops custom-scheme navigations in
  // several cases. Only literal loopback hosts pass the http exception, so
  // ?redirect= still can't become an open redirector or leak a token to a
  // foreign origin.
  const isLoopbackRedirect =
    !!redirectUrl && /^http:\/\/(127\.0\.0\.1|\[::1\]|localhost)(:\d+)?\//i.test(redirectUrl);
  const appRedirect =
    redirectUrl && (isLoopbackRedirect || (!/^https?:\/\//i.test(redirectUrl) && !redirectUrl.startsWith('/')))
      ? redirectUrl
      : '';
  const returnToAppWithSession = (token: string, data?: {
    refreshToken?: string | null; customerId?: string | null; email?: string | null;
    firstName?: string | null; lastName?: string | null; phone?: string | null;
    customerType?: string | null;
  }) => {
    const sep = appRedirect.includes('?') ? '&' : '?';
    const p = new URLSearchParams();
    p.set('status', 'success');
    if (token) p.set('token', token);
    if (data?.refreshToken) p.set('refreshToken', String(data.refreshToken));
    if (data?.customerId) p.set('customerId', String(data.customerId));
    if (data?.email) p.set('email', String(data.email));
    if (data?.firstName) p.set('firstName', String(data.firstName));
    if (data?.lastName) p.set('lastName', String(data.lastName));
    if (data?.phone) p.set('phone', String(data.phone));
    const ct = data?.customerType || signupUserType;
    if (ct) p.set('customerType', String(ct));
    const url = `${appRedirect}${sep}${p.toString()}`;
    setAppHandbackUrl(url); // keep the manual fallback visible if the auto-launch is blocked
    window.location.href = url;
  };
  const loggedOut = searchParams.get('loggedOut') === 'true' || searchParams.get('logged_out') === 'true';
  const sessionExpired = searchParams.get('session_expired') === 'true';
  const [showLoggedOutBanner, setShowLoggedOutBanner] = useState(false);
  const [showSessionExpiredBanner, setShowSessionExpiredBanner] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  // Only a team-member login can use an emailed code, so the link shows in browsers where one has signed in before.
  const [codeSignInOffered, setCodeSignInOffered] = useState(false);
  useEffect(() => { setCodeSignInOffered(codeSignInRemembered()); }, []);
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [showPostLoginModal, setShowPostLoginModal] = useState(false);
  // Set when a signed-in session is ready to hand back to a desktop/mobile app.
  // Renders the return-to-app overlay: the button re-fires the redirect with a
  // fresh user gesture, because Chrome refuses custom-scheme navigations once
  // the login round-trip has consumed or outlived the submit click's activation.
  const [appHandbackUrl, setAppHandbackUrl] = useState('');
  const [loggedInUserName, setLoggedInUserName] = useState('');
  const [loggedInUserType, setLoggedInUserType] = useState<string | undefined>(undefined);
  const [googleLoginLoading, setGoogleLoginLoading] = useState(false);
  const [appleLoginLoading, setAppleLoginLoading] = useState(false);

  useEffect(() => { if (redirectUrl) localStorage.setItem('authRedirectUrl', redirectUrl); }, [redirectUrl]);
  useEffect(() => { if (loggedOut) { logoutUser(); setShowLoggedOutBanner(true); const t = setTimeout(() => setShowLoggedOutBanner(false), 5000); return () => clearTimeout(t); } }, [loggedOut, logoutUser]);
  useEffect(() => { if (sessionExpired) { logoutUser(); setShowSessionExpiredBanner(true); const t = setTimeout(() => setShowSessionExpiredBanner(false), 5000); return () => clearTimeout(t); } }, [sessionExpired, logoutUser]);

  const loginIsDisabled = !loginEmail || !loginPassword;

  // Only accept a `redirect` param that is either
  //   (a) an internal path starting with '/' (no '//' or '/\')
  //   (b) an absolute URL whose host is on an allow-list (dashboard.connekyt.com, connekyt.com)
  // Anything else → fall back to the default internal page. This closes the
  // open-redirect + token-leak vuln where ?redirect=https://evil.example would
  // exfil the JWT as a query param.
  const DASHBOARD_URL_ENV = process.env.NEXT_PUBLIC_DASHBOARD_URL || 'https://dashboard.connekyt.com';
  const REDIRECT_HOST_ALLOWLIST = new Set<string>(
    [
      'connekyt.com',
      'www.connekyt.com',
      'dashboard.connekyt.com',
      (() => { try { return new URL(DASHBOARD_URL_ENV).host; } catch { return ''; } })(),
      'localhost:3000',
      'localhost:3001',
    ].filter(Boolean)
  );
  const isSafeRedirect = (raw: string | null): string | null => {
    if (!raw) return null;
    // Internal path
    if (raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/\\')) return raw;
    // Absolute URL - host must be allow-listed
    try {
      const u = new URL(raw, window.location.origin);
      if (u.origin === window.location.origin) return u.pathname + u.search + u.hash;
      if (REDIRECT_HOST_ALLOWLIST.has(u.host)) return u.toString();
    } catch {
      // fall through
    }
    return null;
  };
  const returnTo = isSafeRedirect(redirectUrl) || '/user/photographers';

  // Helper: redirect to dashboard with booking params (for book-now flows).
  // No token in the URL - the amoria_auth HttpOnly cookie scoped to
  // .connekyt.com carries auth across subdomains automatically.
  /**
   * Where a signed-in user belongs: the DASHBOARD, on a path for their role.
   *
   * `events` rather than `home` because it is the one section every role has -
   * client, photographer, event-coordinator and user all define it, while
   * photographer has no `home` at all.
   */
  const dashboardUrlFor = (customerType?: string) => {
    const rawType = (customerType || loggedInUserType || 'client').toLowerCase();
    const userType = rawType === 'coordinator' ? 'event-coordinator' : rawType;
    const dashUrl = process.env.NEXT_PUBLIC_DASHBOARD_URL || 'https://dashboard.connekyt.com';
    return new URL(`${dashUrl}/user/${userType}/events`);
  };

  const redirectToBookingDashboard = (customerType?: string) => {
    const returnToUrl = new URL(returnTo, window.location.origin);
    const photographerId = returnToUrl.searchParams.get('id');
    const packageId = returnToUrl.searchParams.get('packageId');
    const dest = dashboardUrlFor(customerType);
    if (photographerId) dest.searchParams.set('photographerId', photographerId);
    if (packageId) dest.searchParams.set('packageId', packageId);
    window.location.href = dest.toString();
  };

  /**
   * The landing after a successful sign-in with no explicit destination.
   *
   * This used to be `router.push(redirectUrl || '/user')`, and `/user` has no
   * page.tsx - there is no such route on this app. Every Google sign-in and
   * sign-up that did not carry a redirectUrl therefore authenticated the user
   * correctly and then dropped them on a 404, signed in, with no way forward
   * except the nav bar. The dashboard is a different origin, so a router.push
   * could never have reached it.
   */
  const redirectAfterLogin = (customerType?: string) => {
    if (goToPostAuthDestination()) return;
    if (redirectUrl) {
      if (redirectUrl.startsWith('http')) window.location.href = redirectUrl;
      else router.push(redirectUrl);
      return;
    }
    window.location.href = dashboardUrlFor(customerType).toString();
  };

  const isBookingRedirect = returnTo.includes('book-now');

  const handleKeepExploring = () => {
    setShowPostLoginModal(false);
    if (returnTo.startsWith('http')) { window.location.href = returnTo; }
    else { router.push(returnTo); }
  };

  const handleGoToDashboard = () => {
    setShowPostLoginModal(false);
    if (returnTo.startsWith('http')) { window.location.href = returnTo; }
    else {
      const returnToUrl = new URL(returnTo, window.location.origin);
      const photographerId = returnToUrl.searchParams.get('id');
      const packageId = returnToUrl.searchParams.get('packageId');
      if (returnToUrl.pathname.includes('book-now') && photographerId) {
        redirectToBookingDashboard();
      } else {
        const token = getAuthToken();
        const refreshTokenValue = getRefreshToken();
        const dashboardUrl = getDashboardUrlWithToken(loggedInUserType, token || undefined, refreshTokenValue || undefined);
        if (dashboardUrl && token) window.open(dashboardUrl, '_blank');
        else window.open('/user/photographers', '_blank');
        router.push(returnTo);
      }
    }
  };

  const handleGoogleLoginSuccess = async (tokenResponse: { access_token: string }) => {
    setGoogleLoginLoading(true); setLoginError('');
    try {
      const googleResponse = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: `Bearer ${tokenResponse.access_token}` } });
      if (!googleResponse.ok) throw new Error('Failed to fetch Google user info');
      const userInfo = await googleResponse.json();
      const response = await googleAuth({ accessToken: tokenResponse.access_token, email: userInfo.email, firstName: userInfo.given_name || '', lastName: userInfo.family_name || '', customerType: 'Client' });
      const data = response.data;
      if (response.success && data?.twoFactorRequired && data?.customerId) { showInfo('Please enter your sign-in code.'); router.push(buildTotpUrl(data)); return; }
      if (response.success && data?.token) {
        const customerType = data.customerType || '';
        if (customerType === 'Viewer') { setLoginError('Viewer accounts can only sign in from event pages.'); showError('Viewer accounts can only sign in from event pages.'); return; }
        const userData = { id: data.id || data.customerId || '', firstName: data.firstName || userInfo.given_name, lastName: data.lastName || userInfo.family_name, email: data.email || userInfo.email, phone: data.phone || '', customerId: data.customerId || '', customerType };
        loginUser(userData, data.token);
        setLoggedInUserName(userData.firstName || 'User'); setLoggedInUserType(customerType); showSuccess('Welcome back!');
        // Desktop/mobile app sign-in: hand the session back and stop here.
        if (appRedirect) { setTimeout(() => returnToAppWithSession(data.token as string, { refreshToken: (data as { refreshToken?: string }).refreshToken, customerId: userData.customerId, email: userData.email, firstName: userData.firstName, lastName: userData.lastName, phone: userData.phone, customerType }), 300); }
        // Auto-redirect for booking flows - skip the PostLoginModal
        else if (dashboardReturn) { setTimeout(() => goToPostAuthDestination(), 300); }
        else if (isBookingRedirect) { setTimeout(() => redirectToBookingDashboard(customerType), 300); }
        else { setShowPostLoginModal(true); }
      } else { const msg = response.error || data?.message || 'Google login failed.'; setLoginError(msg); showError(msg); }
    } catch (err) { const msg = err instanceof Error ? err.message : 'An error occurred during Google login.'; setLoginError(msg); showError(msg); }
    finally { setGoogleLoginLoading(false); }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setLoginError('');
    if (!isOnline) { showWarning('You are offline.'); return; }
    if (!loginIsDisabled) {
      setLoginLoading(true);
      try {
        const response = await login({ email: loginEmail.trim().toLowerCase(), password: loginPassword });
        const data = response.data;
        // Security gates first - a locked / 2FA account is never bypassed.
        if (data?.accountLocked === true || data?.accountLocked === 'true') { setLoginError(c.lockedOut); setLoginLoading(false); return; }
        if (data?.twoFactorRequired && data?.customerId) { showInfo('Please enter your sign-in code.'); setLoginLoading(false); router.push(buildTotpUrl(data)); return; }

        // Unverified accounts go to OTP FIRST. The profile-completion modal
        // is shown right AFTER verification (on the verify-otp page), not
        // before - per product: "right after verification should come back
        // and show the modal".
        // The app redirect (Studio loopback / mobile deep link) rides along so
        // verification can still hand the session back to the calling app.
        if (data?.otpVerified === false && data?.customerId) { showWarning(data?.message || 'Please verify your phone number.'); setLoginLoading(false); router.push(buildVerifyOtpUrl(String(data.customerId), { email: loginEmail, customerType: data?.customerType ? String(data.customerType) : undefined, firstName: data?.firstName ? String(data.firstName) : undefined, lastName: data?.lastName ? String(data.lastName) : undefined, phone: data?.phone ? String(data.phone) : undefined }, redirectUrl || undefined)); return; }

        // FORCED FIRST-LOGIN PASSWORD CHANGE.
        // TeamService.inviteTeamMember persists invited members with
        // isPasswordChanged=false; the backend login response sets
        // mustChangePassword=true for those. We route them to the
        // change-password page on knockout itself, BEFORE the
        // photographer-completion wizard or the dashboard hand-off,
        // so they never see a flash of UI they can't fully use until
        // they've picked their own password.
        if (data?.mustChangePassword === true) {
          // Persist the token so the change-password form can attach
          // it as a Bearer header when calling /set-new-password.
          if (data?.token) setAuthToken(data.token);
          setLoginLoading(false);
          const params = new URLSearchParams();
          params.set('email', loginEmail);
          if (data?.customerType) params.set('customerType', String(data.customerType));
          router.push(`/user/auth/change-password?${params.toString()}`);
          return;
        }

        // A photographer with something left to answer meets the studio once more, and may finish later. It used to come back at every sign-in
        // until 100 percent, which nobody without a price list could reach, accepted photographers included. The server says who is missing what
        // (lib/photographer/journey.ts). A team member inherits the owner's type but not the profile, so they are never asked.
        {
          const ct = (data?.customerType || data?.user?.userType || '');
          const isPhotographer = String(ct).toLowerCase() === 'photographer';
          const isTeamMember = data?.isTeamMember === true;
          const pct = typeof data?.profileCompletionPercentage === 'number'
            ? data.profileCompletionPercentage : 100;
          if (isPhotographer && !isTeamMember && pct < 100 && data?.token) setAuthToken(data.token); // authenticates the question and the studio's saves
          if (isPhotographer && !isTeamMember && pct < 100 && data?.token && wantsStudio(await getJourney())) {
            setCompletionCtx({
              firstName: data.firstName || data.user?.firstName || '',
              lastName: data.lastName || data.user?.lastName || '',
              phone: data.phone || '',
              customerId: String(data.customerId || ''),
              customerType: String(ct),
              email: data.email || loginEmail,
              otpVerified: true, // this branch only runs for verified users
              missingItems: Array.isArray(data.missingItems) ? data.missingItems : [],
            });
            setLoginLoading(false);
            setShowCompletionWizard(true);
            return;
          }
        }

        if (response.success && data) {
          const customerType = data.user?.userType || data.customerType || '';
          // A workspace collaborator opens a workspace, never a dashboard of their own: straight in, or the picker when there are several.
          if (isCollaboratorType(customerType)) {
            loginUser({ id: data.id || '', firstName: data.firstName || '', lastName: data.lastName || '', email: data.email || loginEmail, phone: '', customerId: data.customerId || '', customerType }, data.token || '');
            const dest = workspaceDestination((data as { workspaces?: Array<{ workspaceId: string }> }).workspaces);
            if (dest.startsWith('http')) window.location.href = dest; else router.push(dest);
            return;
          }
          if (customerType === 'Viewer') { setLoginError('Viewer accounts can only sign in from event pages.'); showError('Viewer accounts can only sign in from event pages.'); setLoginLoading(false); return; }
          const userData = { id: data.id || data.user?.id || '', firstName: data.firstName || data.user?.firstName || '', lastName: data.lastName || data.user?.lastName || '', email: data.email || data.user?.email || loginEmail, phone: data.phone || '', customerId: data.customerId || '', customerType };
          loginUser(userData, data.token || '');
          setLoggedInUserName(userData.firstName || 'User'); setLoggedInUserType(customerType); showSuccess('Welcome back!');
          // Desktop/mobile app sign-in: hand the session back and stop here.
          if (appRedirect) { setTimeout(() => returnToAppWithSession(data.token || '', { refreshToken: (data as { refreshToken?: string }).refreshToken, customerId: userData.customerId, email: userData.email, firstName: userData.firstName, lastName: userData.lastName, phone: userData.phone, customerType }), 300); }
          // Auto-redirect for booking flows - skip the PostLoginModal
          else if (dashboardReturn) { setTimeout(() => goToPostAuthDestination(), 300); }
        else if (isBookingRedirect) { setTimeout(() => redirectToBookingDashboard(customerType), 300); }
          else { setShowPostLoginModal(true); }
        } else { const msg = response.error || data?.message || 'Login failed.'; setLoginError(msg); showError(msg); }
      } catch (err) { const msg = err instanceof Error ? err.message : 'An error occurred.'; setLoginError(msg); showError(msg); }
      finally { setLoginLoading(false); }
    }
  };

  // ═══════════════════════════════════════════════════════════════
  // ── SIGNUP STATE & HANDLERS ───────────────────────────────────
  // ═══════════════════════════════════════════════════════════════
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  // A photographer's username: the name clients see on cards and chats, instead of their real name.
  const [username, setUsername] = useState('');
  /** Their own name unless they choose another: one question less, and never an empty card. */
  const shownName = (username.trim() || `${firstName} ${lastName}`).trim().slice(0, 40);
  const [nameOpen, setNameOpen] = useState(false);
  const [signupEmail, setSignupEmail] = useState('');
  // Optional photographer referral code or link. Prefilled from ?ref= (connekyt.com/join?ref=CODE).
  const [referralCode, setReferralCode] = useState(() => searchParams.get('ref') || '');
  const [signupPassword, setSignupPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  // International phone input value - digits ("250788123456") is the wire
  // format every signup/OTP/onboarding consumer below submits as `phone`.
  const [phoneVal, setPhoneVal] = useState<PhoneValue | null>(null);
  const phoneDigits = phoneVal?.digits ?? '';
  const [signupLoading, setSignupLoading] = useState(false);
  const [googleSignupLoading, setGoogleSignupLoading] = useState(false);
  const [appleSignupLoading, setAppleSignupLoading] = useState(false);
  const [isGooglePreFilled, setIsGooglePreFilled] = useState(false);

  // Open the right door for the invitation, once per outcome.
  const invitePlanKey = invitePlan?.key;
  useEffect(() => {
    if (!invitePlan) return;
    if (invitePlan.view === 'signup') {
      setIsLogin(false);
      setSelectedUserType('Photographer');
      setShowUserTypeModal(false);
      if (invitePlan.email) setSignupEmail(invitePlan.email);
      window.history.replaceState(null, '', '/user/auth/signup');
    } else if (invitePlan.view === 'login') {
      setIsLogin(true);
      if (invitePlan.email) setLoginEmail(invitePlan.email);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invitePlanKey]);
  const [signupErrors, setSignupErrors] = useState<{ [key: string]: string }>({});
  // Photographer onboarding state - shown after signup, before OTP
  const [showPhotographerOnboarding, setShowPhotographerOnboarding] = useState(false);
  const [pendingOtpRedirectUrl, setPendingOtpRedirectUrl] = useState('');

  // Post-login profile-completion gate. When a photographer logs in with an
  // incomplete profile (anything except KYC), we open the SAME onboarding
  // wizard as a blocking modal - they cannot reach the dashboard (or even
  // OTP) until it's 100%. completionCtx carries identity + how to resume.
  const [showCompletionWizard, setShowCompletionWizard] = useState(false);
  const [completionCtx, setCompletionCtx] = useState<{
    firstName: string; lastName: string; phone: string;
    customerId: string; customerType: string; email: string;
    otpVerified: boolean; missingItems: string[];
  } | null>(null);

  // Strength model. The four "required" checks line up with the backend's
  // PasswordPolicyService rules - we surface each one so the user can see
  // what's still missing as they type. The bonus checks (length tiers,
  // case mixing) only feed the visual strength bar; they don't block
  // submission. The bar climbs through five steps:
  //   0 (none) → 1 weak → 2 fair → 3 good → 4 strong
  // and submission is allowed at level 3+ (i.e. all four required checks
  // pass AND we've earned at least one bonus). This stops obvious garbage
  // like "abcd1234@" while still allowing real-but-not-paranoid passwords.
  const passwordChecks = React.useMemo(() => {
    const pwd = signupPassword || '';
    const lengthOk = pwd.length >= 8;
    const hasLetter = /[a-zA-Z]/.test(pwd);
    const hasDigit = /\d/.test(pwd);
    const hasSpecial = /[@!#$%^&*=+]/.test(pwd);
    const required = [lengthOk, hasLetter, hasDigit, hasSpecial];
    const requiredScore = required.filter(Boolean).length; // 0..4

    // Bonus signals - these don't block, just push the strength bar higher.
    const longer = pwd.length >= 12;
    const mixedCase = /[a-z]/.test(pwd) && /[A-Z]/.test(pwd);
    const bonusScore = (longer ? 1 : 0) + (mixedCase ? 1 : 0);

    // Compose final 0..4 score. Required gates the floor; bonus tops it off.
    let score = 0;
    if (pwd.length === 0) score = 0;
    else if (requiredScore < 4) score = Math.min(2, requiredScore);
    else score = Math.min(4, 2 + bonusScore);

    const allRequiredMet = requiredScore === 4;
    const strongEnough = allRequiredMet && score >= 3;

    return { lengthOk, hasLetter, hasDigit, hasSpecial, longer, mixedCase, score, allRequiredMet, strongEnough };
  }, [signupPassword]);

  // Block submission on the same criteria the strength meter exposes - no
  // point letting the user click "Create account" with a password the
  // backend will reject. The password is asked once: it can be looked at with Show.
  const signupIsDisabled = !firstName || !lastName || !signupEmail || !phoneVal?.isValid
    || !signupPassword
    || !passwordChecks.strongEnough;

  const validatePassword = (pwd: string) => /\d/.test(pwd) && /[a-zA-Z]/.test(pwd) && /[@!#$%^&*=+]/.test(pwd) && pwd.length >= 8;

  // ─── Apple sign-in (login). Never creates an account: no role is known here, so an
  // unknown Apple ID is handed to registration (action 3 / needsRole from the backend).
  const handleAppleLoginSuccess = async (credential: AppleWebCredential) => {
    setAppleLoginLoading(true); setLoginError('');
    try {
      const response = await appleAuth({ ...credential, customerType: 'Client', createIfMissing: false });
      const data = response.data;
      if (response.success && data?.needsRole) {
        // Apple will not resend the name on the next attempt; apple-js.ts cached it.
        showInfo('No account is linked to this Apple ID yet. Choose how you will use Connekyt to sign up.');
        setIsLogin(false); setShowUserTypeModal(true);
        window.history.replaceState(null, '', '/user/auth/signup');
        return;
      }
      if (response.success && data?.twoFactorRequired && data?.customerId) { showInfo('Please enter your sign-in code.'); router.push(buildTotpUrl(data)); return; }
      if (response.success && data?.token) {
        const customerType = data.customerType || '';
        if (customerType === 'Viewer') { setLoginError('Viewer accounts can only sign in from event pages.'); showError('Viewer accounts can only sign in from event pages.'); return; }
        const userData = { id: data.id || data.customerId || '', firstName: data.firstName || credential.firstName || '', lastName: data.lastName || credential.lastName || '', email: data.email || credential.email || '', phone: data.phone || '', customerId: data.customerId || '', customerType };
        loginUser(userData, data.token);
        forgetAppleHandshake(credential.appleUserId);
        setLoggedInUserName(userData.firstName || 'User'); setLoggedInUserType(customerType); showSuccess('Welcome back!');
        if (appRedirect) { setTimeout(() => returnToAppWithSession(data.token as string, { refreshToken: data.refreshToken, customerId: userData.customerId, email: userData.email, firstName: userData.firstName, lastName: userData.lastName, phone: userData.phone, customerType }), 300); }
        else if (dashboardReturn) { setTimeout(() => goToPostAuthDestination(), 300); }
        else if (isBookingRedirect) { setTimeout(() => redirectToBookingDashboard(customerType), 300); }
        else { setShowPostLoginModal(true); }
      } else { const msg = response.error || data?.message || 'Apple sign-in failed.'; setLoginError(msg); showError(msg); }
    } catch (err) { const msg = err instanceof Error ? err.message : 'An error occurred during Apple sign-in.'; setLoginError(msg); showError(msg); }
    finally { setAppleLoginLoading(false); }
  };

  // ─── Apple sign-up: the role chosen in UserTypeModal is applied when the account is created.
  const handleAppleSignupSuccess = async (credential: AppleWebCredential) => {
    setAppleSignupLoading(true);
    try {
      const br = await appleAuth({ ...credential, customerType: signupUserType, createIfMissing: true });
      if (br.success && br.data?.twoFactorRequired && br.data?.customerId) { showInfo('Please enter your sign-in code.'); router.push(buildTotpUrl(br.data)); return; }
      if (br.success && br.data?.token) {
        setAuthToken(br.data.token);
        forgetAppleHandshake(credential.appleUserId);
        if (await toStudio({ firstName: credential.firstName, lastName: credential.lastName, ...br.data } as never)) return;
        showSuccess(appRedirect ? 'Welcome! Returning to the app…' : 'Welcome! Redirecting...');
        if (appRedirect) { setTimeout(() => returnToAppWithSession(br.data!.token as string, br.data), 300); }
        else if (dashboardReturn) { setTimeout(() => goToPostAuthDestination(), 300); }
        else if (isBookingRedirect) { setTimeout(() => redirectToBookingDashboard(br.data?.customerType), 300); }
        else { redirectAfterLogin(br.data?.customerType as string | undefined); }
        return;
      }
      const msg = br.error || br.data?.message || 'Apple sign-up failed.'; showError(msg);
    } catch (err) { showError(err instanceof Error ? err.message : 'Apple sign-up failed.'); }
    finally { setAppleSignupLoading(false); }
  };

  const handleGoogleSignupSuccess = async (tokenResponse: { access_token: string }) => {
    setGoogleSignupLoading(true);
    try {
      const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: `Bearer ${tokenResponse.access_token}` } });
      if (!response.ok) throw new Error('Failed to fetch Google user info');
      const userInfo = await response.json();
      try {
        const br = await googleAuth({ accessToken: tokenResponse.access_token, email: userInfo.email, firstName: userInfo.given_name || '', lastName: userInfo.family_name || '', customerType: signupUserType });
        if (br.success && br.data?.twoFactorRequired && br.data?.customerId) { showInfo('Please enter your sign-in code.'); router.push(buildTotpUrl(br.data)); return; }
        if (br.success && br.data?.token) {
          setAuthToken(br.data.token);
          // The email already had an account, and its role is NOT the one just
          // picked. The backend keeps the stored role on purpose - one email is
          // one account - but without this the user is silently dropped into a
          // dashboard for a role they did not choose and cannot explain.
          if ((br.data as { roleAlreadySet?: boolean }).roleAlreadySet) {
            const registeredAs = String((br.data as { registeredAs?: string }).registeredAs || '')
              .replace('Event-coordinator', 'Event coordinator');
            showInfo(
              `You already have a Connekyt account as a ${registeredAs}. `
              + 'We have signed you in. Your account type cannot be changed here.',
            );
          } else {
            showSuccess(appRedirect ? 'Welcome! Returning to the app…' : 'Welcome back! Redirecting...');
          }
          if (await toStudio({ firstName: userInfo.given_name, lastName: userInfo.family_name, email: userInfo.email, ...br.data } as never)) return;
          if (appRedirect) { setTimeout(() => returnToAppWithSession(br.data!.token as string, br.data), 300); }
          else if (dashboardReturn) { setTimeout(() => goToPostAuthDestination(), 300); }
        else if (isBookingRedirect) { setTimeout(() => redirectToBookingDashboard(br.data?.customerType), 300); }
          else { redirectAfterLogin(br.data?.customerType as string | undefined); }
          return;
        }
      } catch { /* continue with form pre-fill */ }
      if (userInfo.given_name) setFirstName(userInfo.given_name);
      if (userInfo.family_name) setLastName(userInfo.family_name);
      if (userInfo.email) setSignupEmail(userInfo.email);
      setIsGooglePreFilled(true);
      showSuccess('Google account connected!');
      showInfo('Enter your phone number and create a password to finish.');
    } catch { showError('Failed to connect Google account.'); }
    finally { setGoogleSignupLoading(false); }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: { [key: string]: string } = {};
    if (!firstName.trim()) newErrors.firstName = tSignup('firstNameRequired');
    if (!lastName.trim()) newErrors.lastName = tSignup('lastNameRequired');
    if (signupUserType.toLowerCase() === 'photographer') {
      const usernameIssue = shownName ? usernameProblem(shownName) : null;
      if (usernameIssue) newErrors.username = usernameIssue;
    }
    if (!phoneVal?.nsn) newErrors.phoneNumber = tSignup('phoneRequired');
    else if (!phoneVal.isValid) newErrors.phoneNumber = 'Please enter a valid phone number';
    // Email is REQUIRED at registration (product decision). The backend and
    // schema still permit phone-only accounts — existing ones keep working and
    // can still sign in — but no NEW account is created without an email.
    if (!signupEmail.trim()) newErrors.email = tSignup('emailRequired');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(signupEmail.trim())) {
      newErrors.email = 'Please enter a valid email address';
    }
    if (!validatePassword(signupPassword)) newErrors.password = tSignup('passwordInvalid');
    setSignupErrors(newErrors);
    if (!isOnline) { showWarning('You are offline.'); return; }
    if (Object.keys(newErrors).length === 0) {
      // Photographers: validate + CREATE THE ACCOUNT here, on the signup
      // step, then open the wizard. The account must exist up front so the
      // wizard's progressive autosave can persist immediately - and, just
      // as importantly, any email/password problem shows on THIS form
      // instead of failing confusingly at the last wizard step.
      //
      // First pre-check the password against the backend's full policy
      // (including the HaveIBeenPwned breach corpus, which the client-side
      // strength meter can't see) BEFORE opening the wizard. Without this a
      // photographer with a breached password fills out all 6 wizard steps
      // and only then gets rejected at the deferred signup() call, with no
      // way to fix the password from inside the wizard. validate-password
      // creates nothing - it just runs the rules and returns the reason.
      if (signupUserType.toLowerCase() === 'photographer') {
        setSignupLoading(true);
        // Email-availability pre-check BEFORE opening the 6-step wizard.
        // signup() is deferred to the wizard's last step, so without this a
        // duplicate email is only caught after all 6 steps are filled.
        try {
          // Email is optional now, so only ask the server about it when one
          // was actually supplied — checking '' would be meaningless.
          const emailCheck = signupEmail.trim()
            ? await checkEmailRemote(signupEmail.trim())
            : null;
          if (emailCheck?.data && emailCheck.data.action === 0) {
            const msg = emailCheck.data.message || 'This email already exists. Please log in to use your account.';
            setSignupErrors({ email: msg });
            showError(msg);
            setSignupLoading(false);
            return;
          }
          // Network/parse failure shouldn't trap the user - signup() at the
          // end still enforces uniqueness server-side.
        } catch {
          // swallow - proceed; signup() remains the source of truth.
        }
        try {
          const pwCheck = await validatePasswordRemote(signupPassword);
          if (pwCheck.data && pwCheck.data.action === 0) {
            const msg = pwCheck.data.message || 'Please choose a stronger password.';
            setSignupErrors({ password: msg });
            showError(msg);
            setSignupLoading(false);
            return;
          }
          // Network/parse failure on the pre-check shouldn't trap the user
          // out of signing up - the real signup() at the end still enforces
          // the policy server-side, so fall through and open the wizard.
        } catch {
          // swallow - proceed; signup() remains the source of truth.
        }
        // Create the account NOW - a bad password / taken email surfaces
        // on THIS form, never deep inside the 6-step wizard. signup() mints
        // a pre-OTP token so the wizard's autosave + finalize authenticate.
        try {
          const resp = await signup({
            firstName, lastName, email: signupEmail,
            phone: phoneDigits,
            customerType: signupUserType, password: signupPassword,
            ...(shownName ? { preferredUsername: shownName } : {}),
            ...(referralCode.trim() ? { referralCode: referralCode.trim() } : {}),
          });
          if (!resp.success || !resp.data || !resp.data.customerId || !resp.data.token) {
            const msg = (resp.success ? '' : resp.error)
              || 'Signup did not complete. Please try again.';
            setSignupErrors(/password/i.test(msg) ? { password: msg } : { email: msg });
            showError(msg);
            setSignupLoading(false);
            return;
          }
          setAuthToken(resp.data.token);
          const otpUrl = buildVerifyOtpUrl(String(resp.data.customerId), { email: signupEmail, customerType: signupUserType, firstName, lastName, phone: phoneDigits }, redirectUrl || undefined);
          setPendingOtpRedirectUrl(otpUrl);
          // Account already exists → the wizard's ensureSession is a no-op.
          photographerSessionRef.current = Promise.resolve({ success: true });
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Signup failed. Please try again.';
          setSignupErrors({ email: msg });
          showError(msg);
          setSignupLoading(false);
          return;
        }
        setSignupLoading(false);
        setShowPhotographerOnboarding(true);
        return;
      }
      setSignupLoading(true);
      try {
        const response = await signup({ firstName, lastName, email: signupEmail, phone: phoneDigits, customerType: signupUserType, password: signupPassword });
        if (response.success && response.data) {
          const customerId = response.data.customerId;
          if (!customerId) { setSignupErrors({ email: 'Missing customer ID.' }); showError('Missing customer ID.'); setSignupLoading(false); return; }
          showSuccess('Account created!');
          const otpUrl = buildVerifyOtpUrl(String(customerId), { email: signupEmail, customerType: signupUserType, firstName, lastName, phone: phoneDigits }, redirectUrl || undefined);
          showInfo('Check your phone for the SMS code.');
          router.push(otpUrl);
        } else { const msg = response.error || 'Signup failed.'; setSignupErrors({ email: msg }); showError(msg); }
      } catch (err) { const msg = err instanceof Error ? err.message : 'An error occurred.'; setSignupErrors({ email: msg }); showError(msg); }
      finally { setSignupLoading(false); }
    }
  };

  // persistPhotographerProfile lives in @/lib/photographer/persist-profile
  // (shared by signup, post-login, and post-OTP completion flows).

  // Session guard for the wizard. In the signup flow the account is already
  // created at the signup step (handleSignupSubmit sets this ref to a
  // resolved success), so this is a no-op. The lazy signup() below is only
  // a fallback for any path that opens the wizard without a session yet.
  // signup() mints a pre-OTP token so the /photographer/* saves authenticate
  // (they resolve the photographer purely from the JWT principal). Memoised
  // via a ref so concurrent callers share one result.
  const photographerSessionRef = React.useRef<Promise<{ success: boolean; error?: string }> | null>(null);
  const ensurePhotographerSession = async (): Promise<{ success: boolean; error?: string }> => {
    if (photographerSessionRef.current) return photographerSessionRef.current;
    const attempt = (async () => {
      const response = await signup({
        firstName, lastName, email: signupEmail,
        phone: phoneDigits,
        customerType: signupUserType, password: signupPassword,
        ...(shownName ? { preferredUsername: shownName } : {}),
        ...(referralCode.trim() ? { referralCode: referralCode.trim() } : {}),
      });
      if (!response.success || !response.data) {
        return { success: false, error: response.error || 'Signup failed. Please try again.' };
      }
      const customerId = response.data.customerId;
      if (!customerId) return { success: false, error: 'Signup succeeded but no customer ID was returned.' };
      if (!response.data.token) {
        return { success: false, error: 'Signup did not return a session token - profile could not be saved. Please try again.' };
      }
      setAuthToken(response.data.token);
      const otpUrl = buildVerifyOtpUrl(String(customerId), { email: signupEmail, customerType: signupUserType, firstName, lastName, phone: phoneDigits }, redirectUrl || undefined);
      setPendingOtpRedirectUrl(otpUrl);
      return { success: true };
    })();
    photographerSessionRef.current = attempt;
    const res = await attempt;
    if (!res.success) photographerSessionRef.current = null; // let the next tick / finalize retry
    return res;
  };

  const handlePhotographerFinalize = async (payload: import('@/app/components/PhotographerOnboarding').OnboardingPayload) => {
    const sess = await ensurePhotographerSession();
    if (!sess.success) throw new Error(sess.error || 'Could not start your session. Please try again.');
    // Idempotent: the wizard passed `existing` so persist skips whatever the
    // autosave already stored - it just fills any gaps and submits.
    await persistPhotographerProfile(payload, {
      firstName, lastName, phone: phoneDigits,
    });
  };

  // Post-login completion: the account already exists and the login response
  // set the auth token (incl. pre-OTP), so we ONLY persist the profile here -
  // no signup(). After it lands the user is at 100% and we resume the
  // original routing (OTP if still unverified, else the dashboard modal).
  const handleCompletionFinalize = async (payload: import('@/app/components/PhotographerOnboarding').OnboardingPayload) => {
    if (!completionCtx) throw new Error('Missing login context. Please log in again.');
    await persistPhotographerProfile(payload, {
      firstName: completionCtx.firstName,
      lastName: completionCtx.lastName,
      phone: completionCtx.phone,
    });
  };

  /** After the studio, or without it: where somebody who is signed in was going. */
  const goOn = (ctx: NonNullable<typeof completionCtx>, later = false) => {
    const userData = { id: ctx.customerId, firstName: ctx.firstName, lastName: ctx.lastName, email: ctx.email, phone: ctx.phone, customerId: ctx.customerId, customerType: ctx.customerType };
    loginUser(userData, getAuthToken() || '');
    setLoggedInUserName(ctx.firstName || 'User');
    setLoggedInUserType(ctx.customerType);
    if (!later) showSuccess('Welcome!');
    if (appRedirect) { setTimeout(() => returnToAppWithSession(getAuthToken() || '', { customerId: ctx.customerId, email: ctx.email, firstName: ctx.firstName, lastName: ctx.lastName, phone: ctx.phone, customerType: ctx.customerType }), 300); }
    else if (dashboardReturn) { setTimeout(() => goToPostAuthDestination(), 300); }
  else if (isBookingRedirect) { setTimeout(() => redirectToBookingDashboard(ctx.customerType), 300); }
    else { setShowPostLoginModal(true); }
  };
  /** A new photographer who came with Google or Apple is verified already, so the studio opens at once. True when it did. */
  const toStudio = async (d: { token?: string; customerId?: string; id?: string; customerType?: string; email?: string; firstName?: string; lastName?: string; phone?: string }): Promise<boolean> => {
    if ((d.customerType || signupUserType).toLowerCase() !== 'photographer' || !wantsStudio(await getJourney())) return false;
    setCompletionCtx({ firstName: d.firstName || '', lastName: d.lastName || '', phone: d.phone || '', customerId: String(d.customerId || d.id || ''), customerType: 'Photographer', email: d.email || '', otpVerified: true, missingItems: [] });
    setShowCompletionWizard(true);
    return true;
  };

  const handleUserTypeSelect = (type: string) => { setSelectedUserType(type); setShowUserTypeModal(false); };

  const isPhotographer = signupUserType.toLowerCase() === 'photographer', busyLogin = googleLoginLoading || appleLoginLoading || loginLoading, busySignup = googleSignupLoading || appleSignupLoading || signupLoading;
  const toLogin = () => { setIsLogin(true); setShowUserTypeModal(false); setSelectedUserType(null); window.history.replaceState(null, '', '/user/auth/login'); };
  const toSignup = () => { setIsLogin(false); window.history.replaceState(null, '', '/user/auth/signup'); };
  const banner = showSessionExpiredBanner ? c.expired : showLoggedOutBanner ? c.out : '';
  const hint = invitePlan && <WorkspaceInviteBanner tone={invitePlan.notice.tone} text={invitePlan.notice.text} />;
  const choosing = !isLogin && showUserTypeModal;

  return (
    <Frame wide={choosing} pic={isLogin ? 'login' : (signupUserType as Pic)} say={isLogin ? c.sayLogin : signupUserType === 'Photographer' ? c.sayPhotographer : signupUserType === 'Coordinator' ? c.sayCoordinator : c.sayClient}>
      {banner && <div className="si-news" role="status">{banner}<button type="button" aria-label={c.close} onClick={() => { setShowSessionExpiredBanner(false); setShowLoggedOutBanner(false); }}>&times;</button></div>}

      {choosing ? (
        <>
          <h1>{c.who}</h1><p>{c.whoLine}</p>
          <div className="si-who">
            {allowedSignupTypes.map((r) => (
              <button key={r} type="button" onClick={() => handleUserTypeSelect(r)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/sign/${r.toLowerCase()}.webp`} alt="" /><span><b>{c.roles[r]}</b>{c.roleLines[r]}</span>
              </button>
            ))}
          </div>
          <p className="si-end">{c.haveOne} <button type="button" className="ln-text" onClick={toLogin}>{c.login}</button></p>
        </>
      ) : isLogin ? (
        <>
          <h1>{c.login}</h1><p>{c.loginLine}</p>
          {hint}
          <form onSubmit={handleLoginSubmit}>
            {loginError && <p className="si-bad" role="alert">{loginError}</p>}
            <Field id="loginEmail" label={c.emailOrPhone}><input type="text" inputMode="email" autoComplete="username" id="loginEmail" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} /></Field>
            <Field id="loginPassword" label={c.password}><Secret id="loginPassword" auto="current-password" value={loginPassword} onChange={setLoginPassword} shown={showPassword} onShow={setShowPassword} words={c} /></Field>
            <div className="si-row">
              <Link className="ln-text" href="/user/auth/forgotpswd">{c.forgot}</Link>
              {/* Only where a team member has signed in before: nobody else can use an emailed code. */}
              {codeSignInOffered && <Link className="ln-text" href="/user/auth/login-code">{c.teamCode}</Link>}
            </div>
            <button type="submit" className="ln-btn ln-btn-pink" disabled={loginIsDisabled || loginLoading}>{loginLoading ? c.going : c.go}</button>
          </form>
          {(!!GOOGLE_CLIENT_ID || appleConfigured) && <><p className="si-or">{c.or}</p><div className="si-more">
            {!!GOOGLE_CLIENT_ID && <Google label={c.googleIn} busyLabel={c.connecting} disabled={busyLogin} onSuccess={handleGoogleLoginSuccess} onError={() => { showError('Google sign-in failed.'); setGoogleLoginLoading(false); }} />}
            <AppleSignInButton label={c.appleIn} busyLabel={c.connecting} onCredential={handleAppleLoginSuccess} onError={(msg) => { setLoginError(msg); showError(msg); }} disabled={busyLogin} />
          </div></>}
          <p className="si-end">{c.newHere} <button type="button" className="ln-text" onClick={toSignup}>{c.create}</button></p>
        </>
      ) : (
        <>
          <p className="si-role"><b>{c.roles[signupUserType]}</b>{!inviteId && <button type="button" className="ln-text" onClick={() => setShowUserTypeModal(true)}>{c.change}</button>}</p>
          <h1>{c.join[signupUserType]}</h1>
          {hint}
          {isGooglePreFilled && <p className="si-tell" role="status">{c.google}</p>}
          {/* A referral code is typed, so whoever brings one uses the form: Google would lose it, and with it the reward of a friend. */}
          {!(isPhotographer && referralCode.trim()) && !isGooglePreFilled && (!!GOOGLE_CLIENT_ID || appleConfigured) && <><div className="si-more" style={{ marginTop: 22 }}>
            {!!GOOGLE_CLIENT_ID && <Google label={c.googleUp} busyLabel={c.connecting} done={isGooglePreFilled ? c.googleDone : undefined} disabled={busySignup} onSuccess={handleGoogleSignupSuccess} onError={() => { showError('Google sign-in failed.'); setGoogleSignupLoading(false); }} />}
            <AppleSignInButton label={c.appleUp} busyLabel={c.connecting} onCredential={handleAppleSignupSuccess} onError={(msg) => showError(msg)} disabled={busySignup} />
          </div><p className="si-or" style={{ marginBottom: -8 }}>{c.or}</p></>}
          <form onSubmit={handleSignupSubmit}>
            <div className="si-two">
              <Field id="firstName" label={c.first} wrong={signupErrors.firstName}><input type="text" id="firstName" autoComplete="given-name" required aria-invalid={!!signupErrors.firstName} aria-describedby={signupErrors.firstName ? 'firstName-wrong' : undefined} value={firstName} readOnly={isGooglePreFilled} onChange={(e) => !isGooglePreFilled && setFirstName(e.target.value)} /></Field>
              <Field id="lastName" label={c.last} wrong={signupErrors.lastName}><input type="text" id="lastName" autoComplete="family-name" required aria-invalid={!!signupErrors.lastName} aria-describedby={signupErrors.lastName ? 'lastName-wrong' : undefined} value={lastName} readOnly={isGooglePreFilled} onChange={(e) => !isGooglePreFilled && setLastName(e.target.value)} /></Field>
            </div>
            {/* The name clients see; the real name stays on the profile page. */}
            {isPhotographer && !nameOpen && !signupErrors.username && <p className="si-seen">{c.seenAs} <b>{inPen(shownName) || '...'}</b> <button type="button" className="ln-text" onClick={() => setNameOpen(true)}>{c.change}</button></p>}
            {isPhotographer && (nameOpen || !!signupErrors.username) && <Field id="username" label={c.username} note={c.usernameNote} wrong={signupErrors.username}><input type="text" id="username" autoComplete="nickname" maxLength={40} placeholder={c.usernameHint} aria-invalid={!!signupErrors.username} aria-describedby={signupErrors.username ? 'username-note username-wrong' : 'username-note'} value={username} onChange={(e) => setUsername(e.target.value)} /></Field>}
            <Field id="signupEmail" label={c.email} note={inviteLocksEmail ? c.locked : undefined} wrong={signupErrors.email}><input type="email" id="signupEmail" autoComplete="email" required readOnly={isGooglePreFilled || inviteLocksEmail} aria-invalid={!!signupErrors.email} aria-describedby={[inviteLocksEmail ? 'signupEmail-note' : '', signupErrors.email ? 'signupEmail-wrong' : ''].filter(Boolean).join(' ') || undefined} value={signupEmail} onChange={(e) => !(isGooglePreFilled || inviteLocksEmail) && setSignupEmail(e.target.value)} /></Field>
            <Field id="phoneNumber" label={c.phone} wrong={signupErrors.phoneNumber}><InternationalPhoneInput id="phoneNumber" onChange={setPhoneVal} disabled={signupLoading} dark={night} ariaLabel={c.phone} /></Field>
            <Field id="signupPassword" label={c.password} wrong={signupErrors.password}>
              <Secret id="signupPassword" auto="new-password" value={signupPassword} onChange={setSignupPassword} shown={showSignupPassword} onShow={setShowSignupPassword} wrong={!!signupErrors.password} words={c} />
              {/* The same rules the server has, said while somebody types: the button stays off until they are met. */}
              {signupPassword.length > 0 && <div className="si-strong" role="status">{[1, 2, 3, 4].map((n) => <i key={n} data-on={passwordChecks.score >= n || undefined} />)}<span>{c.strong[passwordChecks.score]}</span></div>}
              {!passwordChecks.strongEnough && <p className="si-rules">{c.rulesTitle} {[passwordChecks.lengthOk, passwordChecks.hasLetter, passwordChecks.hasDigit, passwordChecks.hasSpecial, passwordChecks.longer || passwordChecks.mixedCase].map((ok, i) => <React.Fragment key={i}>{' '}<span data-ok={ok || undefined}>{ok ? '✓ ' : ''}{c.rules[i]}</span></React.Fragment>)}</p>}
            </Field>
            {isPhotographer && <ReferralCodeField value={referralCode} onChange={setReferralCode} disabled={signupLoading} />}
            <p className="si-end" style={{ margin: 0 }}>{c.terms} <a href="/user/terms-of-service">{c.termsOf}</a> {c.and} <a href="/user/privacy-policy">{c.privacy}</a>.</p>
            <button type="submit" className="ln-btn ln-btn-pink" disabled={signupIsDisabled || signupLoading}>{signupLoading ? c.creating : isPhotographer ? c.next : c.createGo}</button>
          </form>
          {!inviteRequiresSignup && <p className="si-end">{c.haveOne} <button type="button" className="ln-text" onClick={toLogin}>{c.login}</button></p>}
        </>
      )}

      <PostLoginModal isOpen={showPostLoginModal} userName={loggedInUserName} onKeepExploring={handleKeepExploring} onGoToDashboard={handleGoToDashboard} />

      {/* Photographer onboarding wizard - after signup, before OTP */}
      {/* Only while it is open: a closed one kept writing its own suggestions into the draft that the other one reads. */}
      {showPhotographerOnboarding && <PhotographerOnboarding
        isOpen={showPhotographerOnboarding}
        onClose={() => { // the account exists and the answers are kept, so finishing later means going on to the code
          setShowPhotographerOnboarding(false);
          if (pendingOtpRedirectUrl) router.push(pendingOtpRedirectUrl);
        }}
        onFinalize={handlePhotographerFinalize}
        onComplete={() => {
          setShowPhotographerOnboarding(false);
          if (pendingOtpRedirectUrl) router.push(pendingOtpRedirectUrl);
        }}
        firstName={firstName}
        lastName={lastName}
        publicName={shownName}
        phone={phoneDigits}
        serverSync
        ensureSession={ensurePhotographerSession}
        then="code"
      />}

      {/* Post-login profile-completion wizard - same component, but the
          account already exists so onFinalize only persists the profile.
          Blocking: closing it just leaves the user on the login page (no
          dashboard, no OTP) until they finish. */}
      {completionCtx && showCompletionWizard && (
        <PhotographerOnboarding
          isOpen={showCompletionWizard}
          onClose={() => { // finishing later is allowed: every answer is kept, and the dashboard says what is missing
            setShowCompletionWizard(false);
            if (completionCtx.otpVerified) goOn(completionCtx, true);
          }}
          onFinalize={handleCompletionFinalize}
          onComplete={() => {
            setShowCompletionWizard(false);
            const ctx = completionCtx;
            if (!ctx) { router.push('/user/auth/login'); return; }
            if (!ctx.otpVerified) {
              // Profile is now 100%; the account still needs OTP.
              router.push(buildVerifyOtpUrl(ctx.customerId, { email: ctx.email }));
              return;
            }
            goOn(ctx);
          }}
          firstName={completionCtx.firstName}
          lastName={completionCtx.lastName}
          phone={completionCtx.phone}
          prefillFromServer
          serverSync
        />
      )}

      {appHandbackUrl && (
        <div className="si-over" role="dialog" aria-modal="true" aria-label={c.inApp}>
          <h1>{c.inApp}</h1><p>{c.inAppLine}</p>
          <button type="button" className="ln-btn ln-btn-pink" onClick={() => { window.location.href = appHandbackUrl; }}>{/^(connektstudio:|http:\/\/(127\.0\.0\.1|localhost))/i.test(appHandbackUrl) ? c.openStudio : c.openApp}</button>
          <p>{c.inAppEnd}</p>
        </div>
      )}
    </Frame>
  );
}

// ── Default export for backward compatibility ──
export default function LoginPage(): React.JSX.Element {
  return <AuthPage initialView="login" />;
}
