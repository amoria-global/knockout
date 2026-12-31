'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useCopy } from './copy';
import Title from './Title';
import { useCalm, useSeen } from './hooks';
import { frame, WALL, type GuestId } from './wall';

const GUESTS: { id: GuestId }[] = [{ id: 'graduate' }, { id: 'dancer' }, { id: 'singer' }];
const SWEEP = 1300;
type Phase = 'wall' | 'scan' | 'found';

/**
 * A playable picture of the selfie search. The matches are marked by hand in wall.ts: no camera, no upload, no face search.
 */
export default function FindYourself() {
  const c = useCopy();
  const calm = useCalm();
  const wall = useRef<HTMLUListElement>(null);
  const seen = useSeen(wall, { threshold: 0.55, once: true });
  const [guest, setGuest] = useState<GuestId | null>(null);
  const [phase, setPhase] = useState<Phase>('wall');
  const [run, setRun] = useState(0);
  const [spots, setSpots] = useState<Record<string, CSSProperties>>({});
  const timer = useRef(0);
  const touched = useRef(false);

  const search = useCallback((who: GuestId) => {
    window.clearTimeout(timer.current);
    setGuest(who);
    setRun((n) => n + 1);
    if (calm) { setPhase('found'); return; }
    setPhase('scan');
    timer.current = window.setTimeout(() => setPhase('found'), SWEEP + 120);
  }, [calm]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Shows itself once to people who only watch.
  useEffect(() => {
    if (!seen || touched.current || calm) return;
    const id = window.setTimeout(() => { if (!touched.current) search('graduate'); }, 500);
    return () => window.clearTimeout(id);
  }, [seen, calm, search]);

  // Where each match lands: one fanned row on a wide wall, two rows on a tall one.
  useLayoutEffect(() => {
    const el = wall.current;
    if (!el || phase !== 'found' || !guest) return;
    const lay = () => {
      const W = el.clientWidth, H = el.clientHeight, tall = H > W;
      const items = [...el.querySelectorAll<HTMLElement>(`[data-who="${guest}"]`)];
      const rows = tall ? [items.slice(0, Math.ceil(items.length / 2)), items.slice(Math.ceil(items.length / 2))] : [items];
      const next: Record<string, CSSProperties> = {};
      let order = 0;
      rows.forEach((row, r) => row.forEach((it, i) => {
        const mid = i - (row.length - 1) / 2;
        const w = tall ? Math.min(W * 0.36, (H * 0.42 * 3) / 4) : Math.min((W * 0.92) / items.length, (H * 0.8 * 3) / 4);
        const x = W / 2 + mid * w * (tall ? 0.86 : 0.97);
        const y = H * (rows.length === 1 ? 0.5 : r ? 0.74 : 0.27) + Math.abs(mid) * w * 0.04;
        next[it.dataset.id!] = {
          transform: `translate(${(x - it.offsetLeft - it.offsetWidth / 2).toFixed(1)}px, ${(y - it.offsetTop - it.offsetHeight / 2).toFixed(1)}px) rotate(${(mid * 2.4).toFixed(1)}deg) scale(${(w / it.offsetWidth).toFixed(3)})`,
          transitionDelay: `${order++ * 55}ms`,
          zIndex: 10 + order,
        };
      }));
      setSpots(next);
    };
    lay();
    const ro = new ResizeObserver(lay);
    ro.observe(el);
    return () => ro.disconnect();
  }, [phase, guest]);

  const count = guest ? WALL.filter((w) => w.who === guest).length : 0;
  const choose = (id: GuestId) => { touched.current = true; search(id); };

  return (
    <section className="ln-find ln-dots" aria-labelledby="ln-find-title">
      <div className="ln-in ln-find-top">
        <div>
          <Title id="ln-find-title" text={c.find.title} />
          <p>{c.find.line}</p>
        </div>
        <div className="ln-guests" role="group" aria-label={c.find.pick}>
          {GUESTS.map((g) => (
            <button key={g.id} type="button" className="ln-guest" aria-pressed={guest === g.id} onClick={() => choose(g.id)}>
              <span className="ln-guest-pic"><img src={`/landing/face-${g.id}.webp`} alt="" width={224} height={224} loading="lazy" decoding="async" /></span>
              {c.find.guests[g.id]}
            </button>
          ))}
        </div>
      </div>
      <ul ref={wall} className="ln-wall" data-phase={phase} aria-label={c.find.wall}>
        {WALL.map((w, i) => {
          const hit = !!guest && w.who === guest;
          return (
            <li
              key={w.id}
              data-id={w.id}
              data-who={w.who}
              data-hit={hit || undefined}
              style={phase === 'found' && hit ? spots[w.id] : undefined}
            >
              <img src={frame(w.id)} alt="" width={330} height={440} loading="lazy" decoding="async" draggable={false} />
              {hit && phase !== 'wall' && <span key={run} className="ln-af" style={{ left: `${w.x * 100}%`, top: `${w.y * 100}%`, width: w.w && `${w.w * 100}%`, '--c10': (i % 10) / 10, '--c5': (i % 5) / 5 } as CSSProperties} aria-hidden="true" />}
            </li>
          );
        })}
        {phase === 'scan' && <li key={run} className="ln-beam" aria-hidden="true" />}
      </ul>
      <div className="ln-in ln-find-end">
        <div className="ln-find-say">
          <p className="ln-count" role="status">
            {phase === 'found' && guest ? c.find.found(count) : phase === 'scan' ? c.find.looking : c.find.wall}
          </p>
          <p className="ln-fine">{c.find.demo}</p>
          {phase === 'found' && <button type="button" className="ln-text" onClick={() => { touched.current = true; setPhase('wall'); setGuest(null); }}>{c.find.again}</button>}
        </div>
        <div className="ln-find-go">
          <a className="ln-btn ln-btn-pink" href="/user/find-my-photos">{c.find.cta}</a>
          <a className="ln-text" href="/user/browse-photos">{c.find.browse}</a>
          <p className="ln-fine">{c.find.real}</p>
        </div>
      </div>
    </section>
  );
}
