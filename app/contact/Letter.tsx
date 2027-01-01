'use client';
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { contactUs } from '@/lib/APIs/public';
import { useToast } from '@/lib/notifications/ToastProvider';
import InternationalPhoneInput, { type PhoneValue } from '../components/phone/InternationalPhoneInput';
import { useL } from '../features/words/use';
import { takeNote } from '../hall/note';
import { useCalm } from '../landing/hooks';
import Title from '../landing/Title';
import { desk } from './clock';
import { CONTACT_COPY } from './copy';

const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type Key = 'name' | 'email' | 'subject' | 'message';
/** write: the sheet. fold: it goes into its envelope while the server takes it. fly: the envelope is on its way. there: it arrived. */
type State = 'write' | 'fold' | 'fly' | 'there';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The stamp: the Convention Centre of Kigali. */
const Stamp = () => <span className="ct-stamp" aria-hidden="true"><img src="/contact/stamp.webp" alt="" width={220} height={264} /><b>Kigali</b></span>;
const Seal = () => <span className="ct-seal"><svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 3c5 0 7 3 12 4s9 2 11 6 1 7 3 11 4 7 3 12-5 7-7 11-3 9-8 11-8 0-12 2-7 2-11 0-9 0-13-3-4-7-6-11-5-6-4-11 3-7 3-12 1-9 5-12 8-3 12-5 7-3 12-3Z" fill="#b0123f" /><circle cx="32" cy="32" r="20" fill="none" stroke="#7d0a2b" strokeWidth="2.5" /><circle cx="32" cy="32" r="18" fill="#c11a4b" /></svg><img src="/logo-192.png" alt="" width={34} height={34} /></span>;

/**
 * The contact form as a letter. It is folded, sealed and flown to our office on the map only after the server has taken it; if that
 * fails it opens again with every word still on it. {@code to} gives the place of the office on the screen.
 */
export default function Letter({ to, onSend, onThere }: { to: () => { x: number; y: number } | null; /** Brings the map and the envelope into view. */ onSend: () => void; onThere: () => void }) {
  const l = useL(), c = CONTACT_COPY[l], calm = useCalm(), id = useId(), { isOnline } = useToast();
  const [f, setF] = useState({ name: '', email: '', subject: '', message: '' }), [phone, setPhone] = useState<PhoneValue | null>(null);
  const [topic, setTopic] = useState<number | null>(null), [miss, setMiss] = useState<Partial<Record<Key, boolean>>>({}), [wrong, setWrong] = useState(''), [state, setState] = useState<State>('write');
  const [came, setCame] = useState({ time: '', email: '' }), box = useRef<HTMLDivElement>(null), env = useRef<HTMLDivElement>(null), head = useRef<HTMLDivElement>(null);

  // What somebody began on another page arrives here.
  useEffect(() => { const n = takeNote(); if (n) setF((x) => ({ ...x, ...n })); }, []);

  const put = (k: Key, v: string) => { setF((x) => ({ ...x, [k]: v })); if (miss[k]) setMiss((m) => ({ ...m, [k]: false })); if (wrong) setWrong(''); };
  const pick = (i: number) => { setTopic(i); if (!f.subject.trim() || Object.values(CONTACT_COPY).some((w) => w.topics.some((t) => t.name === f.subject))) put('subject', c.topics[i].name); };

  const fly = async () => {
    const el = env.current, goal = to(); if (!el || !goal || calm) return;
    const r = el.getBoundingClientRect(), dx = goal.x - (r.left + r.width / 2), dy = goal.y - (r.top + r.height / 2), up = Math.min(150, 60 + Math.abs(dx) * .22);
    await el.animate([
      { transform: 'translate(0, 0) rotate(0deg) scale(1)' }, { transform: 'translate(0, -14px) rotate(-3deg) scale(1.03)', offset: .14 },
      { transform: `translate(${dx * .5}px, ${dy * .5 - up}px) rotate(${dx < 0 ? -16 : 16}deg) scale(.52)`, offset: .6 }, { transform: `translate(${dx}px, ${dy}px) rotate(0deg) scale(.07)`, opacity: 1, offset: .97 }, { transform: `translate(${dx}px, ${dy}px) scale(.03)`, opacity: 0 },
    ], { duration: 1900, easing: 'cubic-bezier(.5, .05, .3, 1)', fill: 'forwards' }).finished.catch(() => {});
  };

  const send = async (e: FormEvent) => {
    e.preventDefault(); if (state !== 'write') return;
    const m = { name: !f.name.trim(), email: !MAIL.test(f.email.trim()), subject: !f.subject.trim(), message: !f.message.trim() };
    setMiss(m); const first = (['subject', 'name', 'email', 'message'] as const).find((k) => m[k]);
    if (first) { document.getElementById(`${id}${first}`)?.focus(); return; }
    if (!isOnline) { setWrong(c.offline); return; }
    setWrong(''); setState('fold'); onSend();
    const [r] = await Promise.all([
      contactUs({ fullName: f.name.trim(), email: f.email.trim(), phone: phone?.digits || '-', subject: f.subject.trim(), message: f.message.trim() }).catch((x: unknown) => ({ success: false, error: x instanceof Error ? x.message : '' })),
      wait(calm ? 0 : 1750),
    ]);
    if (!r.success) { setState('write'); setWrong(l === 'en' && r.error ? r.error : c.failed); return; }
    setCame({ time: desk(new Date()).time, email: f.email.trim() }); setState('fly');
    if (!calm) { await wait(900); await fly(); }
    onThere(); setState('there'); setF({ name: '', email: '', subject: '', message: '' }); setPhone(null); setTopic(null);
    requestAnimationFrame(() => head.current?.focus({ preventScroll: true }));
  };

  const line = (k: Key, label: string, field: ReactNode) => <div className="ct-row" data-bad={miss[k] || undefined}><label htmlFor={`${id}${k}`}>{label}</label>{field}{miss[k] && <small id={`${id}${k}x`} role="alert">{c.miss[k]}</small>}</div>;
  const say = (k: Key) => ({ id: `${id}${k}`, name: k, value: f[k], 'aria-invalid': miss[k] || undefined, 'aria-describedby': miss[k] ? `${id}${k}x` : undefined, onChange: (e: { target: { value: string } }) => put(k, e.target.value) });

  return (
    <div className="ct-post" ref={box} data-state={state}>
      <form className="ct-sheet" onSubmit={send} noValidate aria-busy={state === 'fold'} inert={state !== 'write'}>
        <Stamp />
        <p className="ct-dear">{c.dear}</p>
        <div className="ct-chips" role="group" aria-label={c.about}><b>{c.about}</b>{c.topics.map((t, i) => <button key={t.name} type="button" aria-pressed={topic === i} onClick={() => pick(i)}>{t.name}</button>)}</div>
        {line('subject', c.topic, <input type="text" autoComplete="off" maxLength={150} {...say('subject')} />)}
        <div className="ct-two">
          {line('name', c.name, <input type="text" autoComplete="name" maxLength={120} {...say('name')} />)}
          {line('email', c.email, <input type="email" autoComplete="email" maxLength={160} {...say('email')} />)}
        </div>
        <div className="ct-two">
          <div className="ct-row ct-phone"><span>{c.phone} <i>({c.maybe})</i></span><InternationalPhoneInput onChange={setPhone} disabled={state !== 'write'} ariaLabel={c.phone} /></div>
          {topic !== null && <p className="ct-tip" aria-live="polite">{c.topics[topic].tip}</p>}
        </div>
        {line('message', c.message, <textarea rows={4} maxLength={4000} data-cap="sentence" placeholder={c.blank} {...say('message')} />)}
        <div className="ct-foot">
          <p className="ct-bye">{c.bye}<em>{f.name.trim() || ' '}</em></p>
          <button type="submit" className="ln-btn ln-btn-pink">{state === 'write' ? c.send : c.sending}</button>
        </div>
        {wrong && <p className="ct-wrong" role="alert">{wrong}</p>}
        <p className="ct-fine">{c.privacy} <a href="/user/privacy-policy">{c.policy}</a></p>
      </form>

      {(state === 'fold' || state === 'fly') && !calm && (
        <div className="ct-env" ref={env} aria-hidden="true">
          <div className="ct-back" /><div className="ct-in"><i /><i /><i /></div><div className="ct-front" /><div className="ct-flap" />
          <Stamp /><p><b>Connekyt</b>EVA Plaza, KK 84B St<br />Kicukiro, Kigali</p><Seal />
        </div>
      )}

      {state === 'there' && (
        <div className="ct-there" ref={head} tabIndex={-1} role="status">
          <span className="ct-mark" aria-hidden="true"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="55" /><circle cx="60" cy="60" r="36" /><path id={`${id}r`} d="M60 60m-43 0a43 43 0 1 1 86 0a43 43 0 1 1 -86 0" /><text><textPath href={`#${id}r`}>KICUKIRO · KIGALI · RWANDA ·</textPath></text></svg><b>{came.time}</b></span>
          <Title text={c.done} /><p>{c.doneLine(came.time, came.email)}</p><p className="ln-fine">{c.spam}</p>
          <button type="button" className="ln-btn ln-btn-line" onClick={() => setState('write')}>{c.again}</button>
        </div>
      )}
    </div>
  );
}
