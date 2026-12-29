'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import InternationalPhoneInput from '../components/phone/InternationalPhoneInput';
import ReferralCodeField from '../components/ReferralCodeField';
import WorkspaceInviteBanner from '../components/auth/WorkspaceInviteBanner';
import { useNight } from '../booking/night';
import { inPen } from '../user/photographers/roster';
import { useSignCopy } from './copy';
import { useWords } from './words';
import Frame, { Field, Pen, Secret } from './Frame';
import { Quick, quickWays } from './Parts';
import type { useSign } from './useSign';

const PLACE: Record<string, 0 | 1 | 2> = { firstName: 0, lastName: 0, username: 0, email: 1, phoneNumber: 1, password: 2 };

/**
 * Joining, one small question at a time: a name, where to reach somebody, a password. Every answer adds a piece to what hangs beside it, so
 * nobody has to count steps. All three questions stay on the page, the ones that are not asked are only hidden, so going back loses nothing.
 */
export default function Join({ s }: { s: ReturnType<typeof useSign> }) {
  const c = useSignCopy(), w = useWords(), night = useNight(), j = s.join, box = useRef<HTMLFormElement>(null), moved = useRef(false);
  const [at, setAt] = useState<0 | 1 | 2>(0);
  const go = (n: 0 | 1 | 2) => { moved.current = true; setAt(n); };
  // The first field of a new question is ready to type in. Not on arrival: a phone would throw its keyboard over the page.
  useEffect(() => { if (moved.current) box.current?.querySelector<HTMLInputElement>(`[data-ask="${at}"] input:not([readonly], [aria-hidden])`)?.focus({ preventScroll: true }); }, [at]);
  // What the server refuses at the end is shown where it was asked.
  useEffect(() => { const first = Object.keys(j.errors).map((k) => PLACE[k] ?? 1).sort()[0]; if (first !== undefined) setAt((n) => (first < n ? first : n)); }, [j.errors]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (j.busyAny || j.checking) return;
    if (at < 2) { if (await j.answered(at as 0 | 1)) go((at + 1) as 1 | 2); return; }
    void j.submit(e);
  };
  const k = j.checks, sharp = j.password ? Math.min(1, k.score * .2 + Math.min(j.password.length, 12) / 60) : 0;
  const [title, line] = at === 0 ? [w.steps.name[0], w.steps.name[1][s.role]] : at === 1 ? w.steps.reach : w.steps.key;
  // A referral code is typed, so whoever brings one uses the form: Google would lose it, and with it the reward of a friend.
  const quick = at === 0 && quickWays && !j.prefilled && !(s.isPhotographer && j.referral.trim());
  const bad = (id: string, key: string) => ({ 'aria-invalid': !!j.errors[key], 'aria-describedby': j.errors[key] ? `${id}-wrong` : undefined });

  return (
    <Frame make={{ kind: s.role, done: at, name: `${j.firstName} ${j.lastName}`, sharp }} say={w.say[s.role][at]}>
      <p className="si-role">{at > 0 ? <button type="button" className="ln-text" onClick={() => go((at - 1) as 0 | 1)}>{w.before}</button> : <><b>{c.roles[s.role]}</b>{!s.invite.id && <button type="button" className="ln-text" onClick={s.chooseAgain}>{c.change}</button>}</>}<span className="ln-hear" role="status">{w.step(at + 1, 3)}</span></p>
      <div className="si-ask" key={at}><h1><Pen text={title} /></h1><p>{line}</p></div>
      {at === 0 && s.invite.notice && <WorkspaceInviteBanner tone={s.invite.notice.tone} text={s.invite.notice.text} />}
      {at === 0 && j.prefilled && <p className="si-tell" role="status">{c.google}</p>}
      {quick && <><Quick up disabled={j.busyAny} google={j.google} googleOff={j.googleOff} apple={j.apple} appleOff={j.appleOff} /><p className="si-or">{w.byHand}</p></>}
      <form ref={box} onSubmit={submit} noValidate>
        <fieldset data-ask="0" hidden={at !== 0}>
          <div className="si-two">
            <Field id="firstName" label={c.first} wrong={j.errors.firstName}><input type="text" id="firstName" autoComplete="given-name" autoCapitalize="words" enterKeyHint="next" required {...bad('firstName', 'firstName')} value={j.firstName} readOnly={j.prefilled} onChange={(e) => !j.prefilled && j.setFirstName(e.target.value)} /></Field>
            <Field id="lastName" label={c.last} wrong={j.errors.lastName}><input type="text" id="lastName" autoComplete="family-name" autoCapitalize="words" enterKeyHint="next" required {...bad('lastName', 'lastName')} value={j.lastName} readOnly={j.prefilled} onChange={(e) => !j.prefilled && j.setLastName(e.target.value)} /></Field>
          </div>
          {/* The name clients see; the real name stays on the profile page. */}
          {s.isPhotographer && !!j.shownName && !j.nameOpen && !j.errors.username && <p className="si-seen">{c.seenAs} <b>{inPen(j.shownName)}</b> <button type="button" className="ln-text" onClick={() => j.setNameOpen(true)}>{c.change}</button></p>}
          {s.isPhotographer && (j.nameOpen || !!j.errors.username) && <Field id="username" label={c.username} note={c.usernameNote} wrong={j.errors.username}><input type="text" id="username" autoComplete="nickname" maxLength={40} placeholder={c.usernameHint} aria-invalid={!!j.errors.username} aria-describedby={j.errors.username ? 'username-note username-wrong' : 'username-note'} value={j.username} onChange={(e) => j.setUsername(e.target.value)} /></Field>}
        </fieldset>
        <fieldset data-ask="1" hidden={at !== 1}>
          <Field id="signupEmail" label={c.email} note={s.invite.locksEmail ? c.locked : undefined} wrong={j.errors.email}><input type="email" id="signupEmail" autoComplete="email" enterKeyHint="next" required readOnly={j.prefilled || s.invite.locksEmail} aria-invalid={!!j.errors.email} aria-describedby={[s.invite.locksEmail ? 'signupEmail-note' : '', j.errors.email ? 'signupEmail-wrong' : ''].filter(Boolean).join(' ') || undefined} value={j.email} onChange={(e) => !(j.prefilled || s.invite.locksEmail) && j.setEmail(e.target.value)} /></Field>
          {j.taken && <button type="button" className="ln-btn ln-btn-line si-wide" onClick={j.loginWithIt}>{w.takenGo}</button>}
          <Field id="phoneNumber" label={c.phone} wrong={j.errors.phoneNumber}><InternationalPhoneInput id="phoneNumber" onChange={j.setPhone} disabled={j.busy} dark={night} ariaLabel={c.phone} /></Field>
        </fieldset>
        <fieldset data-ask="2" hidden={at !== 2}>
          {/* For the keeper of passwords: which account this one is for. */}
          <input type="email" className="ln-hear" autoComplete="username" tabIndex={-1} aria-hidden="true" readOnly value={j.email} />
          <Field id="signupPassword" label={c.password} wrong={j.errors.password}>
            <Secret id="signupPassword" auto="new-password" value={j.password} onChange={j.setPassword} shown={j.shown} onShow={j.setShown} wrong={!!j.errors.password} words={c} />
            {/* The same rules the server has, said while somebody types: the button stays off until they are met. */}
            <ul className="si-rules" aria-label={c.rulesTitle}>{[k.lengthOk, k.hasLetter, k.hasDigit, k.hasSpecial, k.longer || k.mixedCase].map((ok, i) => <li key={i} data-ok={ok || undefined}>{c.rules[i]}</li>)}</ul>
            {j.password.length > 0 && <p className="ln-hear" role="status">{c.strong[k.score]}</p>}
          </Field>
          {s.isPhotographer && <ReferralCodeField value={j.referral} onChange={j.setReferral} disabled={j.busy} />}
          <p className="si-end" style={{ margin: 0 }}>{c.terms} <a href="/user/terms-of-service">{c.termsOf}</a> {c.and} <a href="/user/privacy-policy">{c.privacy}</a>.</p>
        </fieldset>
        <button type="submit" className="ln-btn ln-btn-pink" disabled={j.busyAny || j.checking || (at === 2 && j.disabled)}>{at < 2 ? (j.checking ? w.looking : w.next) : j.busy ? c.creating : s.isPhotographer ? c.next : c.createGo}</button>
      </form>
      {at === 0 && !s.invite.needsAccount && <p className="si-end">{c.haveOne} <button type="button" className="ln-text" onClick={s.toLogin}>{c.login}</button></p>}
    </Frame>
  );
}
