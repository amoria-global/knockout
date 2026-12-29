'use client';
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import PostLoginModal from '@/app/components/PostLoginModal';
import WorkspaceInviteBanner from '@/app/components/auth/WorkspaceInviteBanner';
import { useSignCopy } from '@/app/sign/copy';
import { useWords } from '@/app/sign/words';
import Frame, { Field, Pen, Secret } from '@/app/sign/Frame';
import { BackToApp, Quick, quickWays } from '@/app/sign/Parts';
import Doors from '@/app/sign/Doors';
import Join from '@/app/sign/Join';
import { useSign } from '@/app/sign/useSign';

const PhotographerOnboarding = dynamic(() => import('@/app/components/PhotographerOnboarding'), { ssr: false });

/** Logging in and joining live on one page, so changing between them loses nothing. What they do is in app/sign/useSign.ts. */
export function AuthPage({ initialView = 'login' }: { initialView?: 'login' | 'signup' }): React.JSX.Element {
  const s = useSign(initialView);
  return (
    <>
      {s.choosing ? <Frame><Doors onPick={s.choose} onLogin={s.toLogin} /></Frame> : s.isLogin ? <Login s={s} /> : <Join key={s.role} s={s} />}
      <div className="ln si-extra">
        {s.banner && <div className="si-news" role="status">{s.banner}<Close onClick={s.closeBanner} /></div>}
        <PostLoginModal isOpen={s.after.open} userName={s.after.name} onKeepExploring={s.after.stay} onGoToDashboard={s.after.dashboard} />
        {/* Only while it is open: a closed one kept writing its own suggestions into the draft that the other one reads. */}
        {s.studio && <PhotographerOnboarding isOpen serverSync {...s.studio} />}
        <BackToApp url={s.after.handback} />
      </div>
    </>
  );
}

function Close({ onClick }: { onClick: () => void }) { const c = useSignCopy(); return <button type="button" aria-label={c.close} onClick={onClick}>&times;</button>; }

function Login({ s }: { s: ReturnType<typeof useSign> }) {
  const c = useSignCopy(), w = useWords(), l = s.login, codeSignInOffered = l.codeSignInOffered;
  // Something is not right: what hangs there shakes, and the way to a new password is offered at once.
  const [shake, setShake] = useState(0), was = useRef('');
  useEffect(() => { if (l.error && l.error !== was.current) setShake((n) => n + 1); was.current = l.error; }, [l.error]);
  return (
    <Frame make={{ kind: 'login', done: s.after.name ? 1 : 0 }} say={w.sayLogin} shake={shake}>
      <h1><Pen text={w.back} /></h1><p>{w.backLine}</p>
      {s.invite.notice && <WorkspaceInviteBanner tone={s.invite.notice.tone} text={s.invite.notice.text} />}
      <form onSubmit={l.submit}>
        {l.error && <p className="si-bad" role="alert">{l.error}</p>}
        <Field id="loginEmail" label={c.emailOrPhone}><input type="text" inputMode="email" autoComplete="username" autoCapitalize="none" enterKeyHint="next" id="loginEmail" value={l.email} onChange={(e) => l.setEmail(e.target.value)} /></Field>
        <Field id="loginPassword" label={c.password}><Secret id="loginPassword" auto="current-password" value={l.password} onChange={l.setPassword} shown={l.shown} onShow={l.setShown} words={c} /></Field>
        <div className="si-row">
          <Link className="ln-text" href="/user/auth/forgotpswd">{c.forgot}</Link>
          {/* Only where a team member has signed in before: nobody else can use an emailed code. */}
          {codeSignInOffered && <Link className="ln-text" href="/user/auth/login-code">{c.teamCode}</Link>}
        </div>
        <button type="submit" className="ln-btn ln-btn-pink" disabled={l.disabled || l.busy}>{l.busy ? c.going : c.go}</button>
      </form>
      {quickWays && <><p className="si-or">{c.or}</p><Quick disabled={l.busyAny} google={l.google} googleOff={l.googleOff} apple={l.apple} appleOff={(m) => l.setError(m)} /></>}
      <p className="si-end">{c.newHere} <button type="button" className="ln-text" onClick={s.toSignup}>{c.create}</button></p>
    </Frame>
  );
}

export default function LoginPage(): React.JSX.Element {
  return <AuthPage initialView="login" />;
}
