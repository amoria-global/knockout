'use client';
import dynamic from 'next/dynamic';
import { useState, type FormEvent, type ReactNode } from 'react';
import type { PublicEvent } from '@/lib/APIs/public';
import Dialog from '../components/Dialog';
import type { PhoneValue } from '../components/phone/InternationalPhoneInput';
import Title from '../landing/Title';
import type { EventCopy } from './eventCopy';
import { clockIn, dayIn } from './facts';
import type { OneEvent } from './useEvent';

const Phone = dynamic(() => import('../components/phone/InternationalPhoneInput'), { ssr: false });
const said = (f: HTMLFormElement, k: string) => String(new FormData(f).get(k) ?? '').trim();

/** The windows of an event's page. One frame, so that all of them open, close and complain in the same way. */
export default function EventWindows({ s, e, c, locale }: { s: OneEvent; e: PublicEvent; c: EventCopy; locale: string }) {
  const [by, setBy] = useState<'mail' | 'phone'>('mail'), [phone, setPhone] = useState<PhoneValue | null>(null), [copied, setCopied] = useState(false);
  if (!s.open) return null;
  const frame = (title: string, line: string, body: ReactNode, go?: { say: string; on: (f: HTMLFormElement) => void }) => (
    <Dialog labelledBy="oe-w" onClose={s.close} busy={s.busy} closeLabel={c.close}>
      <form noValidate onSubmit={(x: FormEvent<HTMLFormElement>) => { x.preventDefault(); go?.on(x.currentTarget); }}>
        <Title id="oe-w" text={title} /><p>{line}</p>
        {body}
        {s.wrong && <p className="wrong" role="alert">{s.wrong}</p>}
        {go && <div className="dg-acts"><button type="submit" className="ln-btn ln-btn-pink" disabled={s.busy}>{s.busy ? c.busy : go.say}</button></div>}
      </form>
    </Dialog>
  );
  const field = (name: string, label: string, o: { type?: string; auto?: string; value?: string; focus?: boolean } = {}) => (
    <label className="fld">{label}<input key={name} name={name} type={o.type ?? 'text'} autoComplete={o.auto} autoCapitalize={o.type === 'email' ? 'none' : 'words'} defaultValue={o.value} autoFocus={o.focus} onChange={() => s.setWrong('')} /></label>
  );

  if (s.open === 'paid') return frame(c.paid.title, c.paid.line, <>
    {field('name', c.paid.name, { auto: 'name', focus: true })}
    <fieldset className="oe-by"><legend>{c.paid.by}</legend>{(['mail', 'phone'] as const).map((k) => <button key={k} type="button" className="ln-chip" aria-pressed={by === k} onClick={() => { setBy(k); s.setWrong(''); }}>{c.paid[k]}</button>)}</fieldset>
    {by === 'mail' ? field('mail', c.paid.mail, { type: 'email', auto: 'email' }) : <div className="fld oe-phone"><Phone onChange={setPhone} disabled={s.busy} ariaLabel={c.paid.phone} /></div>}
    <p className="oe-else"><button type="button" className="ln-text" onClick={() => s.go(`/user/events/join-package?id=${e.id}`)}>{c.paid.buy}</button></p>
  </>, { say: c.paid.go, on: (f) => s.claim(said(f, 'name'), by === 'mail' ? said(f, 'mail').toLowerCase() : '', by === 'phone' ? phone?.digits ?? '' : '') });

  if (s.open === 'code') return frame(c.codeW.title, c.codeW.line, <label className="fld">{c.codeW.label}<input name="code" className="oe-code" defaultValue={s.code} autoFocus autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={() => s.setWrong('')} /></label>, { say: c.codeW.go, on: (f) => s.useCode(said(f, 'code')) });

  if (s.open === 'who') return frame(c.who.title, s.group.restricted ? c.who.restricted : c.who.line, <>{field('name', c.who.name, { auto: 'name', focus: true })}{field('mail', c.who.mail, { type: 'email', auto: 'email', value: s.group.mail })}</>, { say: c.who.go, on: (f) => s.join(said(f, 'name'), said(f, 'mail').toLowerCase()) });

  if (s.open === 'pass' && s.pass) {
    const p = s.pass, full = p.remainingSlots === 0;
    return frame(c.passW.title, c.passW.line, <>
      <div className="oe-pass"><b>{p.code}</b><button type="button" className="ln-btn ln-btn-2 ln-btn-line" onClick={() => { void navigator.clipboard?.writeText(p.code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2200); }).catch(() => {}); }}>{copied ? c.passW.copied : c.passW.copy}</button></div>
      <dl className="oe-seats">{p.viewerCount != null && <div><dt>{c.passW.seats}</dt><dd>{p.viewerCount}</dd></div>}{p.remainingSlots != null && <div><dt>{c.passW.open}</dt><dd>{p.remainingSlots}</dd></div>}</dl>
      {p.expiresAt && <p className="ln-fine">{c.passW.until(new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, { dateStyle: 'long', timeStyle: 'short' }).format(new Date(p.expiresAt)))}</p>}
      {full ? <p className="ln-fine">{c.passW.full}</p> : field('mail', c.passW.mail, { type: 'email', auto: 'off' })}
      {s.good && <p className="oe-good" role="status">{s.good}</p>}
      {!!p.invitedViewers?.length && <><h3 className="oe-list">{c.passW.list}</h3><ul className="oe-invited">{p.invitedViewers.map((v) => <li key={v.email}>{v.name || v.email}</li>)}</ul></>}
    </>, full ? undefined : { say: c.passW.send, on: (f) => { s.invite(said(f, 'mail').toLowerCase()); } });
  }

  if (s.open === 'reserved') {
    const day = [dayIn(e.eventDate, locale, { weekday: 'long', day: 'numeric', month: 'long' }), clockIn(e.startTime, locale)].filter(Boolean).join(', ');
    return frame(s.wasGroup ? c.reserved.group : c.reserved.title, day ? c.reserved.line(e.title, day) : c.reserved.lineBare(e.title), <p className="oe-mail">{c.reserved.mail}</p>, { say: c.reserved.ok, on: s.close });
  }
  if (s.open === 'place') return frame(c.place.title, c.place.line, <p className="ln-fine oe-mail">{s.place?.where && `${c.place.you(s.place.where)} `}{c.place.ask}</p>, { say: c.place.ok, on: s.close });
  return null;
}
