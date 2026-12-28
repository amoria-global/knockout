'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { PeopleCopy } from './copy';

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** The coming Saturday, today included, and the one after it. */
export function saturdays(from = new Date()): [string, string] {
  const a = new Date(from), b = new Date(from);
  a.setDate(a.getDate() + ((6 - a.getDay() + 7) % 7));
  b.setTime(a.getTime()); b.setDate(b.getDate() + 7);
  return [iso(a), iso(b)];
}
export const dayName = (on: string, locale: string) => (on ? new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, { day: 'numeric', month: 'long' }).format(new Date(`${on}T12:00:00`)) : '');

/** One word of the sentence that can be changed: a button, and under it what may stand there. */
function Slot({ name, says, set, children }: { name: string; says: string; set: boolean; children: (done: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLSpanElement>(null), key = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLElement>('[aria-pressed="true"], .ps-pop button')?.focus({ preventScroll: true });
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); key.current?.focus(); } };
    document.addEventListener('pointerdown', out); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <span className="ps-slot" ref={box}>
      <button ref={key} type="button" className="ck-keep-radius" data-set={set || undefined} aria-expanded={open} aria-label={`${name} ${says}`} onClick={() => setOpen(!open)}>{says}</button>
      {open && <span className="ps-pop" role="group" aria-label={name}><b>{name}</b>{children(() => { setOpen(false); key.current?.focus({ preventScroll: true }); })}</span>}
    </span>
  );
}

/** The search as one sentence: I need a photographer for a wedding, in Kigali, on 12 March. */
export default function Sentence({ category, city, on, kinds, cities, locale, c, onChange }: {
  category: string; city: string; on: string; kinds: string[]; cities: string[]; locale: string; c: PeopleCopy; onChange: (p: { category?: string; city?: string; on?: string }) => void;
}) {
  const [a, b] = saturdays(), today = iso(new Date());
  const chip = (label: string, chosen: boolean, act: () => void) => <button key={label} type="button" className="ln-chip" aria-pressed={chosen} onClick={act}>{label}</button>;
  return (
    <p className="ps">
      {c.need}{' '}
      <Slot name={c.pickKind} says={c.kind[category] ?? category} set={!!category}>{(done) => <span className="ln-chips">{['', ...kinds.map((k) => k.toLowerCase())].map((k) => chip(c.kind[k] ?? k, k === category, () => { onChange({ category: k }); done(); }))}</span>}</Slot>{' '}
      <Slot name={c.pickCity} says={c.where(city)} set={!!city}>{(done) => <span className="ln-chips">{['', ...cities].map((k) => chip(k || c.where(''), k === city, () => { onChange({ city: k }); done(); }))}</span>}</Slot>{' '}
      <Slot name={c.pickDay} says={c.when(dayName(on, locale))} set={!!on}>
        {(done) => (
          <>
            <span className="ln-chips">{chip(c.any, !on, () => { onChange({ on: '' }); done(); })}{chip(c.saturday, on === a, () => { onChange({ on: a }); done(); })}{chip(c.nextSaturday, on === b, () => { onChange({ on: b }); done(); })}</span>
            <label>{c.day}<input type="date" value={on} min={today} onChange={(e) => { if (e.target.value >= today) onChange({ on: e.target.value }); }} /></label>
          </>
        )}
      </Slot>.
    </p>
  );
}
