'use client';
import { useState } from 'react';
import { useLanguage } from '../../providers/LanguageProvider';
import Frame from './Frame';
import { usePayCopy } from './payCopy';

/** A group has paid for a stream: its code, how long it works, and who has been invited. */
export default function GroupPass(p: { event: string; code: string; people: number; paid: string; until: string | null; refid: string | null; left: number; email: string; onEmail: (v: string) => void; busy: boolean; error?: string; note?: string; invited: string[]; onInvite: () => void; live: boolean; onGo: () => void; onClose: () => void }) {
  const c = usePayCopy(), g = c.group, { locale } = useLanguage(), [copied, setCopied] = useState(false);
  const until = p.until ? new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(p.until)) : '';
  return (
    <Frame night tone="good" party title={g.title} subtitle={p.event} money={p.paid} onClose={p.onClose} scene={<div className="pay-pass"><b data-x={p.code} /><span data-x={g.people(p.people)} /></div>}>
      <div>
        <h3 tabIndex={-1}>{g.head}</h3><p className="pay-soft">{g.line} {until && g.until(until)}</p>
        <p className="pay-code" data-big=""><code>{p.code}</code><button type="button" className="ln-btn ln-btn-line" onClick={() => navigator.clipboard?.writeText(p.code).then(() => setCopied(true)).catch(() => {})}><span aria-live="polite">{copied ? c.after.copied : c.after.copy}</span></button></p>
        <form onSubmit={(e) => { e.preventDefault(); if (p.email.trim() && !p.busy) p.onInvite(); }}>
          <label className="pay-line"><b>{g.invite} <small>{p.left > 0 ? g.left(p.left) : g.full}</small></b>{p.left > 0 && <span className="pay-join"><input type="email" value={p.email} placeholder={g.place} onChange={(e) => p.onEmail(e.target.value)} /><button type="submit" className="ln-btn ln-btn-navy" disabled={!p.email.trim() || p.busy}>{p.busy ? g.sending : g.send}</button></span>}</label>
          {p.error && <p className="pay-bad" role="alert">{p.error}</p>}{p.note && <p className="pay-soft" role="status">{p.note}</p>}
        </form>
        {p.invited.length > 0 && <ul className="pay-guests">{p.invited.map((x) => <li key={x}><span>{x}</span>{g.sent}</li>)}</ul>}
        <button type="button" className="ln-btn ln-btn-pink pay-go" onClick={p.onGo}>{p.live ? g.watch : g.back}</button>
        {p.refid && <p className="pay-soft">{c.ref} {p.refid}</p>}
      </div>
    </Frame>
  );
}
