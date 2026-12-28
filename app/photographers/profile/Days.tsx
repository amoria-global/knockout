'use client';
import { useEffect, useMemo, useState } from 'react';
import { getBookedDates, type BookedDate } from '@/lib/APIs/public';
import Icon from '../../explore/Icon';
import type { ProfileCopy } from './copy';

const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/** Two months of the photographer's diary. A free day is a button that begins the booking; a taken one is struck through. */
export default function Days({ id, onDay, c, locale }: { id: string; onDay: (d: string) => void; c: ProfileCopy; locale: string }) {
  // The month is that of the visitor, not of the server that drew the page before.
  const [first, setFirst] = useState<{ y: number; m: number } | null>(null), [dates, setDates] = useState<BookedDate[]>([]);
  useEffect(() => {
    const now = new Date(), to = new Date(now.getFullYear() + 1, now.getMonth(), now.getDate());
    setFirst({ y: now.getFullYear(), m: now.getMonth() });
    getBookedDates({ photographerId: id, from: iso(now.getFullYear(), now.getMonth(), now.getDate()), to: iso(to.getFullYear(), to.getMonth(), to.getDate()), includePartial: true }).then((r) => { if (r.success && Array.isArray(r.data)) setDates(r.data); }).catch(() => {});
  }, [id]);
  const names = useMemo(() => Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(new Date(2024, 0, 1 + i))), [locale]);
  if (!first) return <div className="pho-days" aria-hidden="true" />;
  const now = new Date(), today = iso(now.getFullYear(), now.getMonth(), now.getDate()), ahead = (first.y - now.getFullYear()) * 12 + first.m - now.getMonth();
  const turn = (by: number) => { const d = new Date(first.y, first.m + by, 1); setFirst({ y: d.getFullYear(), m: d.getMonth() }); };
  const month = (add: number) => {
    const at = new Date(first.y, first.m + add, 1), y = at.getFullYear(), m = at.getMonth(), lead = (at.getDay() + 6) % 7;
    return (
      <div className="pho-month" key={`${y}-${m}`}>
        <h3>{new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(at)}</h3>
        <div>
          {names.map((n) => <span key={n} aria-hidden="true">{n}</span>)}
          {Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => {
            const d = iso(y, m, i + 1), hit = dates.find((x) => x.date === d), taken = !!hit && hit.isFullDay !== false, part = !!hit && !taken, past = d < today;
            const said = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(y, m, i + 1));
            return <button key={d} type="button" className="ck-keep-radius" style={i ? undefined : { gridColumnStart: lead + 1 }} disabled={past || taken} data-taken={(taken && !past) || undefined} data-part={(part && !past) || undefined} aria-label={`${said}${taken ? `, ${c.taken}` : part ? `, ${c.part}` : ''}`} onClick={() => onDay(d)}>{i + 1}</button>;
          })}
        </div>
      </div>
    );
  };
  return (
    <div className="pho-days">
      {month(0)}{month(1)}
      <button type="button" className="pho-turn" data-side="left" onClick={() => turn(-1)} disabled={ahead <= 0} aria-label={c.prev}><Icon name="left" size={22} /></button>
      <button type="button" className="pho-turn" data-side="right" onClick={() => turn(1)} disabled={ahead >= 11} aria-label={c.after}><Icon name="right" size={22} /></button>
      {dates.some((x) => x.isFullDay === false) && <p className="pho-key"><i aria-hidden="true" /> {c.part}</p>}
    </div>
  );
}
