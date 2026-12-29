'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import Dialog from '../components/Dialog';
import OtpInput from '../components/OtpInput';
import InternationalPhoneInput, { type PhoneValue } from '../components/phone/InternationalPhoneInput';
import { useSignCopy } from './copy';
import { useWords } from './words';
import { Field, Pen, Secret } from './Frame';
import { Quick, NewPassword, goodPassword } from './Parts';
import { Hang, Thing } from './Stage';
import '../components/sizes.css';
import '../styles/base.css';
import './sign.css';

export type SeatStep = 'login' | 'signup' | 'otp';
type Text = [string, (v: string) => void];
type Props = {
  step: SeatStep; onStep: (s: SeatStep) => void; onClose: () => void; error: string; busy: boolean; googleBusy: boolean;
  loginEmail: Text; loginPassword: Text; first: Text; last: Text; email: Text; password: Text; phone: PhoneValue | null; setPhone: (v: PhoneValue | null) => void;
  onLogin: () => void; onJoin: () => void; google: (t: { access_token: string }) => void; googleOff: () => void;
  code: { to: string; value: string; set: (v: string) => void; check: (v?: string) => void; error?: string; hint?: string; locked: boolean; shakeKey: number; again: () => void; sending: boolean; wait: number; notice?: string | null; sendError?: string | null };
};

/** Somebody who came to watch wants to write or send a gift. They get a ticket with their name on it, in the same three small questions as everybody, without leaving the show. */
export default function SeatWindow(p: Props) {
  const c = useSignCopy(), w = useWords(), [at, setAt] = useState<0 | 1 | 2>(0), [bad, setBad] = useState<Record<string, string>>({}), form = useRef<HTMLFormElement>(null);
  const join = p.step === 'signup', busy = p.busy || p.googleBusy, name = `${p.first[0]} ${p.last[0]}`;
  useEffect(() => { if (at) form.current?.querySelector<HTMLInputElement>(`[data-ask="${at}"] input`)?.focus({ preventScroll: true }); }, [at]);
  const next = (e: FormEvent) => {
    e.preventDefault(); if (busy) return;
    const x: Record<string, string> = {};
    if (at === 0) { if (!p.first[0].trim()) x.first = w.need.first; if (!p.last[0].trim()) x.last = w.need.last; }
    if (at === 1) { const m = p.email[0].trim(); if (!m) x.email = w.need.email; else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m)) x.email = w.need.emailBad; if (!p.phone?.nsn) x.phone = w.need.phone; else if (!p.phone.isValid) x.phone = w.need.phoneBad; }
    setBad(x); if (Object.keys(x).length) return;
    if (at < 2) setAt((at + 1) as 1 | 2); else if (goodPassword(p.password[0])) p.onJoin();
  };
  const done = p.step === 'otp' ? 3 : join ? at : 0, title = p.step === 'otp' ? w.seat.code : join && at > 0 ? (at === 1 ? w.steps.reach[0] : w.steps.key[0]) : w.seat.title;
  const line = p.step === 'otp' ? w.seat.sent(p.code.to) : join && at === 1 ? w.steps.reach[1] : join && at === 2 ? '' : w.seat.line;

  return (
    <div data-ck-theme="dark" className="rm-win"><div className="ln rm-win si si-seat" data-no-translate="">
      <Dialog labelledBy="si-seat" onClose={p.onClose} busy={p.busy} closeLabel={c.close}>
        <div className="st" data-kind="Viewer" aria-hidden="true"><i className="st-light" /><i className="st-wire" /><Hang at={-2.4} reach={240} nudge={`${done}${p.error}`} className="st-one"><i className="st-peg" /><i className="st-peg" /><Thing kind="Viewer" done={done} name={join || p.step === 'otp' ? name : ''} /></Hang></div>
        <div className="si-do">
          <h1 id="si-seat"><Pen text={title} /></h1>{line && <p>{line}</p>}
          {p.step !== 'otp' && !(join && at > 0) && <div className="ln-chips si-two-ways" role="group">{(['login', 'signup'] as const).map((k) => <button key={k} type="button" className="ln-chip" aria-pressed={p.step === k} onClick={() => { setBad({}); p.onStep(k); }}>{k === 'login' ? w.seat.in : w.seat.join}</button>)}</div>}
          {p.error && <p className="si-bad" role="alert">{p.error}</p>}
          {p.step === 'login' && (
            <form onSubmit={(e) => { e.preventDefault(); if (!busy) p.onLogin(); }}>
              <Field id="seat-mail" label={c.email}><input id="seat-mail" type="email" autoComplete="username" value={p.loginEmail[0]} onChange={(e) => p.loginEmail[1](e.target.value)} /></Field>
              <Field id="seat-pass" label={c.password}><Look id="seat-pass" auto="current-password" v={p.loginPassword} /></Field>
              <button type="submit" className="ln-btn ln-btn-pink" disabled={busy}>{p.busy ? c.going : c.go}</button>
              <p className="si-end" style={{ margin: 0 }}><a href="/user/auth/forgotpswd">{c.forgot}</a></p>
            </form>
          )}
          {join && (
            <form ref={form} onSubmit={next} noValidate>
              <fieldset data-ask="0" hidden={at !== 0}><div className="si-two">
                <Field id="seat-first" label={c.first} wrong={bad.first}><input id="seat-first" autoComplete="given-name" autoCapitalize="words" value={p.first[0]} onChange={(e) => p.first[1](e.target.value)} /></Field>
                <Field id="seat-last" label={c.last} wrong={bad.last}><input id="seat-last" autoComplete="family-name" autoCapitalize="words" value={p.last[0]} onChange={(e) => p.last[1](e.target.value)} /></Field>
              </div></fieldset>
              <fieldset data-ask="1" hidden={at !== 1}>
                <Field id="seat-email" label={c.email} wrong={bad.email}><input id="seat-email" type="email" autoComplete="email" value={p.email[0]} onChange={(e) => p.email[1](e.target.value)} /></Field>
                <Field id="seat-phone" label={c.phone} wrong={bad.phone}><InternationalPhoneInput id="seat-phone" dark onChange={p.setPhone} disabled={p.busy} ariaLabel={c.phone} /></Field>
              </fieldset>
              <fieldset data-ask="2" hidden={at !== 2}>
                <NewPassword id="seat-new" value={p.password[0]} onChange={p.password[1]} />
                <p className="si-end" style={{ margin: 0 }}>{c.terms} <a href="/user/terms-of-service" target="_blank">{c.termsOf}</a> {c.and} <a href="/user/privacy-policy" target="_blank">{c.privacy}</a>.</p>
              </fieldset>
              <button type="submit" className="ln-btn ln-btn-pink" disabled={busy || (at === 2 && !goodPassword(p.password[0]))}>{at < 2 ? w.next : p.busy ? c.creating : w.seat.go}</button>
              {at > 0 && <button type="button" className="ln-text" onClick={() => setAt((at - 1) as 0 | 1)}>{w.before}</button>}
            </form>
          )}
          {p.step !== 'otp' && at === 0 && <Quick up={join} only disabled={busy} google={p.google} googleOff={p.googleOff} />}
          {p.step === 'otp' && (
            <div className="si-code">
              <OtpInput id="stream-code" value={p.code.value} onChange={p.code.set} onComplete={(v) => p.code.check(v)} error={p.code.error} hint={p.code.hint} busy={p.busy} disabled={p.code.locked} shakeKey={p.code.shakeKey} accent="#9cc2ff" colors={{ border: '#435576', bg: '#162136', text: '#eef3fb', muted: '#b4c0d4' }} />
              <button type="button" className="ln-btn ln-btn-pink si-wide" style={{ marginTop: 16 }} onClick={() => p.code.check()} disabled={p.busy || p.code.locked || p.code.value.length < 6}>{p.busy ? c.checking : w.seat.go}</button>
              {p.code.sendError && <p className="si-wrong" role="alert">{p.code.sendError}</p>}
              <button type="button" className="ln-text" onClick={p.code.again} disabled={p.code.sending || p.code.wait > 0}>{p.code.sending ? c.sending : p.code.wait > 0 ? c.newIn(p.code.wait) : c.resend}</button>
            </div>
          )}
        </div>
      </Dialog>
    </div></div>
  );
}

function Look({ id, auto, v }: { id: string; auto: string; v: Text }) { const c = useSignCopy(), [shown, setShown] = useState(false); return <Secret id={id} auto={auto} value={v[0]} onChange={v[1]} shown={shown} onShow={setShown} words={c} />; }
