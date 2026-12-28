'use client';
import { useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import Icon from '../explore/Icon';
import { LanguageContext } from '../providers/LanguageProvider';
import './dayPick.css';

const WORDS = {
  en: { pick: 'Choose a day', back: 'Month before', on: 'Next month', month: 'Month', year: 'Year', time: 'Time' },
  fr: { pick: 'Choisissez un jour', back: 'Mois précédent', on: 'Mois suivant', month: 'Mois', year: 'Année', time: 'Heure' },
  es: { pick: 'Elige un día', back: 'Mes anterior', on: 'Mes siguiente', month: 'Mes', year: 'Año', time: 'Hora' },
};
function useWords() { const l = useContext(LanguageContext)?.locale, k = (l && l in WORDS ? l : 'en') as keyof typeof WORDS; return { w: WORDS[k], locale: k === 'en' ? 'en-GB' : k }; }
const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;
export const isoDay = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const todayIso = () => { const n = new Date(); return isoDay(n.getFullYear(), n.getMonth(), n.getDate()); };

/** One month as a wall calendar. A day that is taken is struck through, like in a diary; the arrow keys walk from day to day. */
export function Calendar({ value, min, shown, setShown, onPick, taken, takenWord }: { value: string; /** The first day that can be chosen. */ min?: string; shown: { year: number; month: number }; setShown: (s: { year: number; month: number }) => void; onPick: (day: string) => void; taken?: (day: string) => boolean; takenWord?: string }) {
  const { w, locale } = useWords(), { year, month } = shown, first = min ?? todayIso(), days = new Date(year, month + 1, 0).getDate(), lead = (new Date(year, month, 1).getDay() + 6) % 7, grid = useRef<HTMLDivElement>(null);
  const turn = (by: number) => { const d = new Date(year, month + by, 1); setShown({ year: d.getFullYear(), month: d.getMonth() }); };
  const names = useMemo(() => Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(new Date(2024, 0, 1 + i))), [locale]);
  const said = useMemo(() => new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), [locale]);
  const walk = (e: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!by) return;
    const all = [...(grid.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])], at = all.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    e.preventDefault();
    for (let i = at + by; i >= 0 && i < all.length; i += Math.sign(by) * (Math.abs(by) === 7 ? 7 : 1)) if (!all[i].disabled) { all[i].focus(); return; }
  };
  return (
    <div className="ckcal" role="group" aria-label={w.pick}>
      <p><button type="button" className="ckcal-turn" onClick={() => turn(-1)} disabled={isoDay(year, month, 1) <= first} aria-label={w.back}><Icon name="left" size={20} /></button><b aria-live="polite">{new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(year, month, 1))}</b><button type="button" className="ckcal-turn" onClick={() => turn(1)} aria-label={w.on}><Icon name="right" size={20} /></button></p>
      <div ref={grid} className="ckcal-days" onKeyDown={walk}>
        {names.map((n) => <span key={n} aria-hidden="true">{n}</span>)}
        {Array.from({ length: days }, (_, i) => {
          const d = isoDay(year, month, i + 1), past = d < first, gone = !past && !!taken?.(d);
          return <button key={d} type="button" className="ck-keep-radius" style={i ? undefined : { gridColumnStart: lead + 1 }} disabled={past || gone} data-taken={gone || undefined} aria-pressed={d === value} aria-label={`${said.format(new Date(year, month, i + 1))}${gone && takenWord ? `, ${takenWord}` : ''}`} onClick={() => onPick(d)}>{i + 1}</button>;
        })}
      </div>
    </div>
  );
}

/** A field for a day. It opens our own calendar instead of the browser's, over everything, on a phone from the lower edge. */
export default function DayPick({ value, onChange, min, id }: { value: string; onChange: (day: string) => void; min?: string; id?: string }) {
  const { w, locale } = useWords(), box = useRef<HTMLDivElement>(null), field = useRef<HTMLButtonElement>(null), auto = useId();
  const at = () => { const [y, m] = (value || min || todayIso()).split('-').map(Number); return { year: y, month: m - 1 }; };
  const [shown, setShown] = useState(at), [open, setOpen] = useState(false);
  const show = () => {
    const el = box.current, f = field.current;
    if (!el?.showPopover || !f) return;
    if (el.matches(':popover-open')) { el.hidePopover(); return; }
    setShown(at());
    el.showPopover();
  };
  // Once the days are in it: under the field, or over it when there is more room there.
  useBeforePaint(() => {
    const el = box.current, f = field.current;
    if (!open || !el || !f) return;
    const r = f.getBoundingClientRect(), high = el.offsetHeight, wide = el.offsetWidth;
    el.style.setProperty('--left', `${Math.max(12, Math.min(r.left, window.innerWidth - wide - 12))}px`);
    el.style.setProperty('--top', `${r.bottom + 6 + high < window.innerHeight - 8 ? r.bottom + 6 : Math.max(8, Math.min(r.top - high - 6, window.innerHeight - high - 8))}px`);
    (el.querySelector<HTMLElement>('[aria-pressed="true"]') ?? el.querySelector<HTMLElement>('.ckcal-days button:not(:disabled)'))?.focus({ preventScroll: true });
  }, [open]);
  return (
    <>
      <button ref={field} id={id} type="button" className="ckday ck-keep-radius" aria-haspopup="dialog" aria-expanded={open} aria-controls={auto} data-empty={value ? undefined : ''} onClick={show}>
        {value ? new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${value}T12:00:00`)) : w.pick}
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 6h16v14H4zM4 10.5h16M8.5 3.5v4M15.5 3.5v4" /></svg>
      </button>
      {/* A press beside the days, inside the label of the field, must not press the field. */}
      <div ref={box} id={auto} popover="auto" className="ckday-pop" role="dialog" aria-label={w.pick} onToggle={(e) => setOpen((e as unknown as { newState: string }).newState === 'open')} onClick={(e) => { if (!(e.target as Element).closest('button')) e.preventDefault(); }}>
        {open && <Calendar value={value} min={min} shown={shown} setShown={setShown} onPick={(d) => { onChange(d); box.current?.hidePopover(); field.current?.focus({ preventScroll: true }); }} />}
      </div>
    </>
  );
}

const HALVES = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
/** A time of the day, every half hour. A time that was written more exactly before is kept in the list. */
export function TimePick({ value, onChange, none }: { value: string; onChange: (time: string) => void; /** What stands there while nothing is chosen; leaving it out makes the time necessary. */ none?: string }) {
  const v = value.slice(0, 5);
  return <select value={v} onChange={(e) => onChange(e.target.value)}>{(none !== undefined || !v) && <option value="">{none ?? '--:--'}</option>}{[...new Set([...HALVES, ...(v ? [v] : [])])].sort().map((t) => <option key={t}>{t}</option>)}</select>;
}

/** A month and a year, "2024-05", for something that lasted: two lists. It is given on when both are known. */
export function MonthPick({ value, onChange, label, disabled }: { value: string; onChange: (month: string) => void; label: string; disabled?: boolean }) {
  const { w, locale } = useWords(), [half, setHalf] = useState<{ y?: string; m?: string }>({}), [y0, m0] = value ? value.split('-') : [], y = half.y ?? y0 ?? '', m = half.m ?? m0 ?? '', now = new Date().getFullYear();
  const set = (p: { y?: string; m?: string }) => { const next = { y, m, ...p }; setHalf(next); onChange(next.y && next.m ? `${next.y}-${next.m}` : ''); };
  return (
    <span className="ckmonth">
      <select aria-label={`${label}, ${w.month}`} value={m} disabled={disabled} onChange={(e) => set({ m: e.target.value })}><option value="">{w.month}</option>{Array.from({ length: 12 }, (_, i) => <option key={i} value={String(i + 1).padStart(2, '0')}>{new Intl.DateTimeFormat(locale, { month: 'short' }).format(new Date(2024, i, 1))}</option>)}</select>
      <select aria-label={`${label}, ${w.year}`} value={y} disabled={disabled} onChange={(e) => set({ y: e.target.value })}><option value="">{w.year}</option>{[...new Set([...Array.from({ length: 45 }, (_, i) => String(now - i)), ...(y ? [y] : [])])].map((x) => <option key={x}>{x}</option>)}</select>
    </span>
  );
}
