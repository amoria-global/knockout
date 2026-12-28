'use client';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { LocationSuggestion } from '@/lib/hybrid/locationSearch';
import Icon, { type Sign } from '../explore/Icon';
import InternationalPhoneInput, { type PhoneValue } from '../components/phone/InternationalPhoneInput';
import OtpInput from '../components/OtpInput';
import type { BookCopy } from './copy';
import { useNight } from './night';
import { pickerOpen } from './openPicker';

export { useNight };

/**
 * The window of both ways to book. On one side stands what is being made: the photographer with the booking written next to them, or the
 * poster of the event. On the other, one question at a time. A phone shows the picture as a band above the question. The button that
 * goes on is always in the same place.
 */
export default function Window({ label, side, band, step, steps, onStep, title, line, back, onClose, busy = false, hidden = false, error, onErrorSeen, foot, turn, c, children }: {
  label: string; side: ReactNode; /** The side in one line, for a phone. */ band: ReactNode; step?: number; steps?: string[]; /** Back to a step that is done, by its number. */ onStep?: (n: number) => void; title: ReactNode; line?: ReactNode; back?: () => void; onClose: () => void;
  /** Something is being sent: the window stays until the answer is there. */ busy?: boolean; /** Another window stands in front. */ hidden?: boolean; error?: string; onErrorSeen?: () => void; foot?: ReactNode; /** Changes with the question, so that it begins at its top. */ turn: string; c: Pick<BookCopy, 'back' | 'close' | 'stepOf' | 'say'>; children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null), room = useRef<HTMLDivElement>(null), latest = useRef({ onClose, busy, hidden });
  useEffect(() => { latest.current = { onClose, busy, hidden }; });
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null, was = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    box.current?.focus({ preventScroll: true });
    const keys = (e: KeyboardEvent) => {
      const el = box.current, now = latest.current;
      if (!el || now.hidden || e.defaultPrevented || pickerOpen()) return;
      if (e.key === 'Escape') { if (!now.busy) now.onClose(); return; }
      if (e.key !== 'Tab') return;
      const all = [...el.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select, textarea, [tabindex="0"]')].filter((x) => x.offsetParent !== null), at = document.activeElement, first = all[0], last = all[all.length - 1];
      if (!first) { e.preventDefault(); return; }
      if (e.shiftKey && (at === first || at === el)) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', keys);
    return () => { document.removeEventListener('keydown', keys); document.body.style.overflow = was; opener?.focus?.({ preventScroll: true }); };
  }, []);
  // A new question begins at its top, and a screen reader hears it.
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } room.current?.scrollTo({ top: 0 }); room.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }); }, [turn]);

  return (
    <div className="ln bk" data-no-translate="" data-hidden={hidden || undefined} inert={hidden}>
      <div ref={box} className="bk-box" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
        <aside className="bk-side">{side}</aside>
        <div className="bk-main">
          <header>
            {back ? <button type="button" className="bk-round" onClick={back} disabled={busy} aria-label={c.back}><Icon name="left" size={20} /></button> : <span className="bk-round" />}
            <div className="bk-band">{band}</div>
            {step && steps && <ol className="bk-trail">{steps.map((x, i) => <li key={x} data-done={i + 1 < step || undefined} aria-current={i + 1 === step ? 'step' : undefined}>{i + 1 < step && onStep ? <button type="button" onClick={() => onStep(i + 1)} disabled={busy}><Icon name="check" size={14} />{x}</button> : <span>{x}</span>}</li>)}</ol>}
            {step && steps && <p className="bk-at" aria-label={c.stepOf(step, steps.length, steps[step - 1])}><b>{steps[step - 1]}</b> <span>{step} / {steps.length}</span></p>}
            <button type="button" className="bk-round" onClick={onClose} disabled={busy} aria-label={c.close}><Icon name="close" size={18} /></button>
            {step && steps && <i className="bk-way" style={{ transform: `scaleX(${step / steps.length})` }} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={step} aria-valuetext={c.stepOf(step, steps.length, steps[step - 1])} />}
          </header>
          {/* What was wrong goes away as soon as somebody puts it right. */}
          <div ref={room} className="bk-room" onChange={() => { if (error) onErrorSeen?.(); }} onClickCapture={() => { if (error) onErrorSeen?.(); }}><div className="bk-ask" key={turn}><h2 tabIndex={-1}>{title}</h2>{line && <p className="bk-line">{line}</p>}{children}</div></div>
          {error && <p className="bk-wrong" role="alert"><span>{c.say(error)}</span>{onErrorSeen && <button type="button" onClick={onErrorSeen} aria-label={c.close}><Icon name="close" size={14} /></button>}</p>}
          {foot && <footer>{foot}</footer>}
        </div>
      </div>
    </div>
  );
}

/** One of a few answers. Cards that behave like radio buttons. */
export function Choices<T extends string | number>({ name, value, options, onPick, look = 'cards' }: { name: string; value: T; options: { value: T; label: ReactNode; note?: ReactNode; sign?: Sign }[]; onPick: (v: T) => void; look?: 'cards' | 'chips' }) {
  const id = useId();
  return (
    <div className={look === 'cards' ? 'bk-cards' : 'ln-chips'} role="radiogroup" aria-label={name}>
      {options.map((o) => (
        <label key={String(o.value)} className={look === 'cards' ? 'bk-card' : 'ln-chip bk-chip'}>
          <input type="radio" name={id} checked={o.value === value} onChange={() => onPick(o.value)} />
          {look === 'cards' && o.sign && <Icon name={o.sign} size={22} />}<span>{look === 'cards' ? <b>{o.label}</b> : o.label}{o.note && <small>{o.note}</small>}</span>
        </label>
      ))}
    </div>
  );
}

/** A question with its field. */
export function Ask({ label, note, wide, bad, children }: { label: ReactNode; note?: ReactNode; wide?: boolean; /** This is what is missing: it is brought into sight and marked. */ bad?: boolean; children: ReactNode }) {
  const box = useRef<HTMLLabelElement>(null);
  useEffect(() => { if (!bad) return; box.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); box.current?.querySelector<HTMLElement>('input, select, textarea, button')?.focus({ preventScroll: true }); }, [bad]);
  return <label ref={box} className="bk-field" data-wide={wide || undefined} data-bad={bad || undefined}><b>{label}</b>{children}{note && <small>{note}</small>}</label>;
}
/** The same for a group that is not one field. */
export function Part({ label, note, children }: { label: ReactNode; note?: ReactNode; children: ReactNode }) {
  return <section className="bk-part"><h3>{label}</h3>{note && <p>{note}</p>}{children}</section>;
}

/** A number that goes up and down, and can be typed. */
export function Count({ label, value, onChange, max = 9999, step = 1, c }: { label: string; value: number; onChange: (n: number) => void; max?: number; step?: number; c: BookCopy }) {
  const set = (n: number) => onChange(Math.max(0, Math.min(max, n)));
  return (
    <div className="bk-count" role="group" aria-label={label}>
      <button type="button" onClick={() => set(value - step)} disabled={value <= 0} aria-label={c.less(label)}>−</button>
      <input type="text" inputMode="numeric" aria-label={label} value={value || ''} placeholder="0" onChange={(e) => set(parseInt(e.target.value.replace(/\D/g, ''), 10) || 0)} />
      <button type="button" onClick={() => set(value + step)} aria-label={c.more(label)}>+</button>
    </div>
  );
}

/** A place, with what the map knows under it while somebody types. */
export function Place({ value, onChange, onPick, found, looking, open, setOpen, placeholder, c }: { value: string; onChange: (v: string) => void; onPick: (p: LocationSuggestion) => void; found: LocationSuggestion[]; looking: boolean; open: boolean; setOpen: (o: boolean) => void; placeholder: string; c: BookCopy }) {
  const box = useRef<HTMLDivElement>(null), shown = open && value.trim().length > 0 && found.length > 0;
  useEffect(() => { if (shown) box.current?.querySelector('ul')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [shown]);
  return (
    <div className="bk-place" ref={box} onBlur={(e) => { if (!box.current?.contains(e.relatedTarget as Node)) setOpen(false); }}
      onKeyDown={(e) => {
        if (!shown || !['ArrowDown', 'ArrowUp', 'Escape'].includes(e.key)) return;
        e.preventDefault(); e.stopPropagation();
        if (e.key === 'Escape') { setOpen(false); box.current?.querySelector('input')?.focus(); return; }
        const all = [...box.current!.querySelectorAll<HTMLElement>('input, [data-hit]')];
        all[Math.min(all.length - 1, Math.max(0, all.indexOf(document.activeElement as HTMLElement) + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus();
      }}>
      <Icon name="pin" size={20} />
      <input type="text" value={value} onChange={(e) => { onChange(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} placeholder={placeholder} autoComplete="off" />
      {shown && <ul aria-label={c.places}>{found.map((p) => <li key={p.id}><button type="button" data-hit="" onMouseDown={(e) => e.preventDefault()} onClick={() => { onPick(p); setOpen(false); }}><b>{p.title}</b>{p.subtitle && <span>{p.subtitle}</span>}</button></li>)}{looking && <li><p role="status">{c.looking}</p></li>}</ul>}
    </div>
  );
}

/** What a sign-in needs to know; both windows bring it from their own logic. */
export interface SignInLogic {
  authStep: 'login' | 'signup' | 'otp'; setAuthStep: (s: 'login' | 'signup' | 'otp') => void; setAuthError: (s: string) => void; authLoading: boolean; googleLoading: boolean; googleLogin: () => void;
  loginEmail: string; setLoginEmail: (s: string) => void; loginPassword: string; setLoginPassword: (s: string) => void; showLoginPassword: boolean; setShowLoginPassword: (f: (v: boolean) => boolean) => void;
  signupFirst: string; setSignupFirst: (s: string) => void; signupLast: string; setSignupLast: (s: string) => void; signupEmail: string; setSignupEmail: (s: string) => void; setSignupPhoneVal: (p: PhoneValue | null) => void; signupPassword: string; setSignupPassword: (s: string) => void; showSignupPassword: boolean; setShowSignupPassword: (f: (v: boolean) => boolean) => void;
  otpEmail: string; otpCustomerId: string; otpValue: string; setOtpValue: (s: string) => void;
  otpResend: { notice?: string | null; error?: string | null; sending: boolean; secondsLeft: number; resend: (id: string) => unknown }; otpRefusal: { error?: string; hint?: string; locked: boolean; shakeKey: number; clear: () => void };
  handleAuthLogin: () => unknown; handleAuthSignup: () => unknown; handleAuthOtp: (code?: string) => unknown;
}

/** Log in, make an account or type the code from the email, without leaving the window. */
export function SignIn({ s, busy = false, c }: { s: SignInLogic; busy?: boolean; c: BookCopy }) {
  const night = useNight(), wait = s.authLoading || busy;
  const secret = (value: string, set: (v: string) => void, shown: boolean, show: (f: (v: boolean) => boolean) => void, auto: string) => (
    <div className="bk-secret"><input type={shown ? 'text' : 'password'} value={value} onChange={(e) => set(e.target.value)} autoComplete={auto} /><button type="button" aria-pressed={shown} onClick={() => show((v) => !v)}>{shown ? c.hide : c.show}</button></div>
  );
  const to = (step: 'login' | 'signup') => { s.setAuthStep(step); s.setAuthError(''); };
  if (s.authStep === 'otp') {
    return (
      <form className="bk-sign" onSubmit={(e) => { e.preventDefault(); void s.handleAuthOtp(); }}>
        <p>{c.codeSent} <b>{s.otpEmail}</b></p>
        {s.otpResend.notice && <p role="status">{s.otpResend.notice}</p>}{s.otpResend.error && <p role="alert">{s.otpResend.error}</p>}
        <OtpInput id="booking-code" value={s.otpValue} onChange={(v) => { s.setOtpValue(v); s.otpRefusal.clear(); }} onComplete={(v) => { void s.handleAuthOtp(v); }} error={s.otpRefusal.error} hint={s.otpRefusal.hint} busy={wait} disabled={s.otpRefusal.locked} shakeKey={s.otpRefusal.shakeKey}
          accent={night ? '#9cc2ff' : '#083A85'} colors={night ? { border: '#435576', bg: '#0b111d', text: '#eef3fb', muted: '#b4c0d4' } : { border: '#bcc8d8', bg: '#fff', text: '#14181f', muted: '#414b5a' }} />
        <button type="submit" className="ln-btn ln-btn-pink" disabled={wait || s.otpRefusal.locked || s.otpValue.length < 6}>{wait ? c.checking : c.verify}</button>
        <button type="button" className="ln-text" onClick={() => s.otpResend.resend(s.otpCustomerId)} disabled={s.otpResend.sending || s.otpResend.secondsLeft > 0}>{s.otpResend.secondsLeft > 0 ? c.resendIn(s.otpResend.secondsLeft) : c.resend}</button>
      </form>
    );
  }
  const google = <button type="button" className="ln-btn ln-btn-line bk-google" onClick={() => s.googleLogin()} disabled={s.googleLoading || wait}><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg>{c.google}</button>;
  return s.authStep === 'login' ? (
    <form className="bk-sign" onSubmit={(e) => { e.preventDefault(); void s.handleAuthLogin(); }}>
      {google}<p className="bk-or">{c.or}</p>
      <Ask label={c.email}><input type="email" inputMode="email" autoComplete="email" value={s.loginEmail} onChange={(e) => s.setLoginEmail(e.target.value)} /></Ask>
      <Ask label={c.password}>{secret(s.loginPassword, s.setLoginPassword, s.showLoginPassword, s.setShowLoginPassword, 'current-password')}</Ask>
      <button type="submit" className="ln-btn ln-btn-pink" disabled={wait}>{wait ? c.checking : c.logIn}</button>
      <p>{c.newHere} <button type="button" className="ln-text" onClick={() => to('signup')}>{c.signUp}</button></p>
    </form>
  ) : (
    <form className="bk-sign" onSubmit={(e) => { e.preventDefault(); void s.handleAuthSignup(); }}>
      <div className="bk-two"><Ask label={c.first}><input autoComplete="given-name" value={s.signupFirst} onChange={(e) => s.setSignupFirst(e.target.value)} /></Ask><Ask label={c.last}><input autoComplete="family-name" value={s.signupLast} onChange={(e) => s.setSignupLast(e.target.value)} /></Ask></div>
      <Ask label={c.email}><input type="email" inputMode="email" autoComplete="email" value={s.signupEmail} onChange={(e) => s.setSignupEmail(e.target.value)} /></Ask>
      <div className="bk-field"><b>{c.phone}</b><InternationalPhoneInput onChange={s.setSignupPhoneVal} disabled={wait} ariaLabel={c.phone} dark={night} /></div>
      <Ask label={c.password}>{secret(s.signupPassword, s.setSignupPassword, s.showSignupPassword, s.setShowSignupPassword, 'new-password')}</Ask>
      <button type="submit" className="ln-btn ln-btn-pink" disabled={wait}>{wait ? c.checking : c.signUp}</button>
      <p>{c.haveOne} <button type="button" className="ln-text" onClick={() => to('login')}>{c.logIn}</button></p>
    </form>
  );
}

/** Where a signed-in person follows their event, by what kind of account they have. */
export function dashboardOf(customerType?: string): string {
  const base = (process.env.NEXT_PUBLIC_DASHBOARD_URL || 'https://dashboard.connekyt.com').replace(/\/$/, ''), role = (customerType || 'client').trim().toLowerCase().replace(/_/g, '-');
  return `${base}/user/${role === 'photographer' || role === 'videographer' ? 'photographer' : ['event-coordinator', 'eventcoordinator', 'coordinator', 'ec'].includes(role) ? 'event-coordinator' : 'client'}/events`;
}

/** The picture an event is told with, by its kind. */
export function posterOf(kind: string): string {
  const k = kind.toLowerCase();
  const name = /wedding|couple|engage/.test(k) ? 'wedding' : /gusaba|tradition|cultur|family|gather/.test(k) ? 'tradition' : /birth|baby|party/.test(k) ? 'birthday' : /graduat/.test(k) ? 'graduation' : /confer|corporate|team|office|podcast|business|commerc|brand|product/.test(k) ? 'conference' : /concert|entertain|music|festival|sport/.test(k) ? 'concert' : /fashion|matern/.test(k) ? 'fashion' : 'portrait';
  return `/booking/${name}.webp`;
}
