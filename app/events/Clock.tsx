'use client';
import { useEffect, useState } from 'react';
import type { EventsCopy } from './copy';
import { until } from './facts';
import './stage.css';

/** Counts down to the start. It appears once the page runs, since the server cannot know the second. Read aloud once, not every second. */
export default function Clock({ to, c, onZero }: { to: number; c: EventsCopy; onZero?: () => void }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  const over = now != null && now >= to;
  useEffect(() => { if (over) onZero?.(); }, [over]); // eslint-disable-line react-hooks/exhaustive-deps
  if (now == null || over) return null;
  const u = until(to - now), parts = (u.d ? ['d', 'h', 'm', 's'] : ['h', 'm', 's']) as ('d' | 'h' | 'm' | 's')[];
  return (
    <div className="ck-clock" role="timer" aria-label={`${c.startsIn} ${u.d} ${c.units.d[u.d === 1 ? 0 : 1]} ${u.h} ${c.units.h[u.h === 1 ? 0 : 1]}`}>
      {parts.map((p) => <span key={p} aria-hidden="true"><b key={u[p]}>{p === 'd' ? u.d : String(u[p]).padStart(2, '0')}</b><small>{c.units[p][u[p] === 1 ? 0 : 1]}</small></span>)}
    </div>
  );
}
