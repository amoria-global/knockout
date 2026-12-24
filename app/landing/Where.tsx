'use client';
import Image from 'next/image';
import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { useCopy } from './copy';
import { work } from './cards';
import type { Town } from './data';
import { DOTS, MAP_H, PLACES } from './rwanda';

const ZOOM = 1.7;
/** Labels that would sit on a neighbour on a small map go somewhere else. */
const SIDE: Record<string, string> = { Kigali: 'below', Musanze: 'above', Muhanga: 'left' };

/** Rwanda in the site's dot grid. Only towns where an approved photographer works are on it, with the number of them. */
export default function Where({ towns }: { towns: Town[] }) {
  const c = useCopy();
  const plate = useRef<HTMLDivElement>(null);
  const [town, setTown] = useState<string | null>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [held, setHeld] = useState(false);
  const from = useRef({ x: 0, y: 0, px: 0, py: 0 });
  const known = towns.filter((t) => PLACES[t.name]);
  const most = Math.max(1, ...known.map((t) => t.count));
  const here = known.find((t) => t.name === town);
  const zoom = here ? ZOOM : 1;

  const bound = (x: number, y: number, z: number) => {
    const el = plate.current;
    if (!el) return { x: 0, y: 0 };
    const mx = el.clientWidth * (z * 0.5 - 0.22), my = el.clientHeight * (z * 0.5 - 0.22);
    return { x: Math.min(mx, Math.max(-mx, x)), y: Math.min(my, Math.max(-my, y)) };
  };
  const visit = (name: string | null) => {
    setTown(name);
    const el = plate.current, p = name ? PLACES[name] : null;
    setPan(el && p ? bound((0.5 - p[0] / 1000) * el.clientWidth * ZOOM, (0.5 - p[1] / MAP_H) * el.clientHeight * ZOOM, ZOOM) : { x: 0, y: 0 });
  };
  const down = (e: PointerEvent) => {
    if ((e.target as Element).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    from.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
    setHeld(true);
  };
  const move = (e: PointerEvent) => { if (held) setPan(bound(from.current.px + e.clientX - from.current.x, from.current.py + e.clientY - from.current.y, zoom)); };
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowLeft: [50, 0], ArrowRight: [-50, 0], ArrowUp: [0, 50], ArrowDown: [0, -50] }[e.key];
    if (!by || e.target !== e.currentTarget) return;
    e.preventDefault();
    setPan((p) => bound(p.x + by[0], p.y + by[1], zoom));
  };

  return (
    <section className="ln-where" aria-labelledby="ln-where-title">
      <div className="ln-where-in">
        <div className="ln-where-say">
          <h2 id="ln-where-title">{c.where.title(known.length)}</h2>
          <p>{c.where.line}</p>
          <div className="ln-chips" role="group" aria-label={c.where.pick}>
            {known.map((t) => (
              <button key={t.name} type="button" className="ln-chip ln-chip-dark" aria-pressed={town === t.name} onClick={() => visit(town === t.name ? null : t.name)}>{t.name}</button>
            ))}
          </div>
          <div className="ln-town" aria-live="polite">
            {here && (
              <>
                <p><b>{here.name}</b> {c.where.count(here.count)}</p>
                <ul>
                  {here.people.slice(0, 4).map((p) => (
                    <li key={p.id}><a href={`/user/photographers/view-profile?id=${encodeURIComponent(p.id)}`} title={p.name}>
                      {(p.avatar || work(p)[0]) ? <Image src={(p.avatar || work(p)[0])!} alt="" width={56} height={56} /> : <i>{p.name.slice(0, 1)}</i>}
                      <span>{p.name}</span>
                    </a></li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
        {known.length > 0 && (
          <div className="ln-map" role="group" aria-label={c.where.map} tabIndex={0} data-held={held || undefined}
            onPointerDown={down} onPointerMove={move} onPointerUp={() => setHeld(false)} onPointerCancel={() => setHeld(false)} onKeyDown={keys}>
            <div ref={plate} className="ln-plate" style={{ aspectRatio: `1000 / ${MAP_H}`, transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`, '--unzoom': 1 / zoom } as CSSProperties}>
              <svg viewBox={`0 0 1000 ${MAP_H}`} aria-hidden="true"><path d={DOTS} stroke="#5f86c4" strokeWidth="6.4" strokeLinecap="round" /></svg>
              {known.map((t) => (
                <button key={t.name} type="button" className="ln-pin" data-side={SIDE[t.name]} aria-label={`${t.name}, ${c.where.count(t.count)}`} aria-pressed={town === t.name}
                  style={{ left: `${PLACES[t.name][0] / 10}%`, top: `${(PLACES[t.name][1] / MAP_H) * 100}%`, '--size': `calc(${(16 + 44 * Math.sqrt(t.count / most)).toFixed(0)}px * var(--pin, 1))` } as CSSProperties}
                  onClick={() => visit(town === t.name ? null : t.name)}>
                  <i>{t.count > 9 ? t.count : ''}</i><span>{t.name}</span>
                </button>
              ))}
            </div>
            {here && <button type="button" className="ln-chip ln-chip-dark ln-map-back" onClick={() => visit(null)}>{c.where.back}</button>}
          </div>
        )}
      </div>
    </section>
  );
}
