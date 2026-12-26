'use client';
import { useEffect, useRef, useState } from 'react';
import { useCalm, useSeen } from './hooks';

const DAY = 86_400_000;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const noon = (day: string) => new Date(`${day}T12:00:00`);
export const today = () => iso(new Date());
/** Whole days from one date to another, whatever the clocks do in between. */
export const daysTo = (from: string, to: string) => Math.round((noon(to).getTime() - noon(from).getTime()) / DAY);

/** The pages that go by on the way from one day to another: every page when it is near, and never more than fifteen. */
export function pagesBetween(from: string, to: string, most = 15): string[] {
  const all = daysTo(from, to), n = Math.min(Math.abs(all), most), out: string[] = [];
  for (let i = 1; i <= n; i++) {
    const t = i / n, d = Math.abs(all) <= most ? all * t : all * t * t * (3 - 2 * t), day = noon(from);
    day.setDate(day.getDate() + Math.round(d));
    if (out[out.length - 1] !== iso(day)) out.push(iso(day));
  }
  return out;
}

function Leaf({ day, locale }: { day: string; locale: string }) {
  const d = noon(day), f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, o).format(d);
  return (
    <>
      <span className="to-month"><span>{f({ month: 'long' })}</span><i>{d.getFullYear()}</i></span>
      <b>{d.getDate()}</b>
      <span className="to-week">{f({ weekday: 'long' })}</span>
    </>
  );
}

/** A calendar on the wall. Its pages go over the top, from today to the day of the event. */
export default function TearOff({ day, locale }: { day: string; locale: string }) {
  const calm = useCalm();
  const box = useRef<HTMLDivElement>(null);
  const seen = useSeen(box, { threshold: 0.5, once: true });
  // Without JavaScript the calendar is simply open at the right day.
  const [shown, setShown] = useState(day);
  const [over, setOver] = useState<{ id: number; day: string }[]>([]);
  const at = useRef<string | null>(null), id = useRef(0);

  useEffect(() => {
    if (!seen || calm) return;
    const from = at.current ?? today(), pages = pagesBetween(from, day);
    let t = 0, i = 0, before = from;
    const turn = () => {
      const next = pages[i++];
      if (!next) return;
      const gone = before;
      before = next; at.current = next;
      setShown(next);
      setOver((o) => [...o.slice(-5), { id: ++id.current, day: gone }]);
      t = window.setTimeout(turn, 75 + 190 * (i / pages.length) ** 4);
    };
    t = window.setTimeout(() => { at.current = from; setShown(from); turn(); }, 120);
    return () => window.clearTimeout(t);
  }, [seen, calm, day]);

  return (
    <div ref={box} className="to" aria-hidden="true">
      <div className="to-block">
        <div className="to-leaf"><Leaf day={calm || !seen ? day : shown} locale={locale} /></div>
        {over.map((o) => (
          <div key={o.id} className="to-leaf to-over" onAnimationEnd={() => setOver((all) => all.filter((x) => x.id !== o.id))}><Leaf day={o.day} locale={locale} /></div>
        ))}
        <div className="to-bind">{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</div>
      </div>
    </div>
  );
}
