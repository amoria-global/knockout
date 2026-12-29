'use client';
import { useState } from 'react';
import AppleSignInButton from '../components/auth/AppleSignInButton';
import { useGoogleLogin } from '../providers/useGoogleLogin';
import { appleConfigured, type AppleWebCredential } from '@/lib/auth/apple-js';
import { useSignCopy } from './copy';
import { mailboxOf, useWords } from './words';
import { Field, GoogleMark, Secret } from './Frame';

const GOOGLE = !!process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
export const quickWays = GOOGLE || appleConfigured;

function Google({ label, busyLabel, disabled, onSuccess, onError }: { label: string; busyLabel: string; disabled: boolean; onSuccess: (t: { access_token: string }) => void; onError: () => void }) {
  const [loading, setLoading] = useState(false);
  const open = useGoogleLogin({ onSuccess: (t) => { setLoading(false); onSuccess(t); }, onError: () => { setLoading(false); onError(); } });
  return <button type="button" className="ln-btn ln-btn-line" disabled={disabled || loading} onClick={() => { setLoading(true); open(); }}><GoogleMark /><span>{loading ? busyLabel : label}</span></button>;
}

/** Google and Apple, for logging in and for joining. */
export function Quick({ up, only, disabled, google, googleOff, apple, appleOff }: { up?: boolean; /** Under a form that is about something else: with the word "or" above it. */ only?: boolean; disabled: boolean; google: (t: { access_token: string }) => void; googleOff: () => void; apple?: (c: AppleWebCredential) => void; appleOff?: (msg: string) => void }) {
  const c = useSignCopy(), both = GOOGLE && appleConfigured && !!apple;
  if (only && !GOOGLE) return null;
  return (
    <>{only && <p className="si-or">{c.or}</p>}<div className="si-more" data-two={both || undefined}>
      {GOOGLE && <Google label={up ? c.googleUp : c.googleIn} busyLabel={c.connecting} disabled={disabled} onSuccess={google} onError={googleOff} />}
      {apple && <AppleSignInButton label={up ? c.appleUp : c.appleIn} busyLabel={c.connecting} onCredential={apple} onError={appleOff ?? (() => {})} disabled={disabled} />}
    </div></>
  );
}

/** The way to where the code or the link arrives: one press instead of looking for it. */
export function ToMail({ email }: { email: string }) {
  const w = useWords(), box = mailboxOf(email);
  return <>{box && <a className="ln-btn ln-btn-line si-wide si-mail" href={box.href} target="_blank" rel="noopener noreferrer">{w.openMail(box.name)}</a>}<p className="si-end">{w.spam}</p></>;
}

/** Back to an app that opened this page to sign in: the button is there because a browser may refuse to go by itself. */
export function BackToApp({ url }: { url: string }) {
  const c = useSignCopy();
  if (!url) return null;
  return (
    <div className="si-over" role="dialog" aria-modal="true" aria-label={c.inApp}>
      <h1>{c.inApp}</h1><p>{c.inAppLine}</p>
      <button type="button" className="ln-btn ln-btn-pink" onClick={() => { window.location.href = url; }}>{/^(connektstudio:|http:\/\/(127\.0\.0\.1|localhost))/i.test(url) ? c.openStudio : c.openApp}</button>
      <p>{c.inAppEnd}</p>
    </div>
  );
}

/** What the server asks of a password, said while somebody types. */
export const passwordRules = (v: string) => [v.length >= 8, /[a-zA-Z]/.test(v), /\d/.test(v), /[@!#$%^&*=+]/.test(v)];
export const goodPassword = (v: string) => passwordRules(v).every(Boolean);
/** A new password, asked once: it can be looked at, so nobody has to write it twice. */
export function NewPassword({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  const c = useSignCopy(), [shown, setShown] = useState(false);
  return <Field id={id} label={c.newPass}><Secret id={id} auto="new-password" value={value} onChange={onChange} shown={shown} onShow={setShown} words={c} /><ul className="si-rules" aria-label={c.rulesTitle}>{passwordRules(value).map((ok, i) => <li key={i} data-ok={ok || undefined}>{c.rules[i]}</li>)}</ul></Field>;
}
