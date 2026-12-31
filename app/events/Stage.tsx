'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import Icon from '../explore/Icon';
import { useCalm, useSeen } from '../landing/hooks';
import { sized } from '../user/photographers/crop';
import './stage.css';

// The wall is carried over to the next page. A page that does not take part refuses, which is no fault worth reporting. This stays for the
// whole visit, because the style sheet that asks for the carrying over stays too.
if (typeof window !== 'undefined') for (const on of ['pageswap', 'pagereveal']) window.addEventListener(on, (e) => {
  const t = (e as Event & { viewTransition?: { ready: Promise<unknown>; finished: Promise<unknown>; updateCallbackDone?: Promise<unknown> } | null }).viewTransition;
  t?.ready.catch(() => {}); t?.finished.catch(() => {}); t?.updateCallbackDone?.catch(() => {});
});

export interface Show { id: string; title: string; photo: string | null }

/**
 * The hall. Whoever comes to the events stands in the front row: a wall of light with the event on it, the crowd before it, and somebody
 * who films it, so that the same picture is also on their phone. The light in the hall is the light of the picture. The two screens at
 * the sides hold the event before and the one after, and a touch brings them to the middle. The event's own page and the pass stand in
 * the same hall, so going from one to the other feels like walking closer (the wall is one shared view transition).
 */
export default function Stage({ shows, at = 0, onAt, still = false, label, over, small = false, quiet = false, children }: {
  shows: Show[]; at?: number; onAt?: (i: number) => void; still?: boolean; /** The name of the button that brings a side screen to the middle. */ label?: (title: string) => string;
  /** On the wall, over the picture. */ over?: ReactNode; small?: boolean; /** Without the beams and the crowd: a conference, a farewell. */ quiet?: boolean; children?: ReactNode;
}) {
  const hall = useRef<HTMLDivElement>(null), calm = useCalm(), seen = useSeen(hall), moving = seen && !calm && !still;
  const n = shows.length, side = (by: number) => (n > 1 && (by > 0 || n > 2) ? shows[(at + by + n) % n] : null), now = shows[at];

  // The hall turns a little with the mouse. Written straight to the element, so nothing is drawn again.
  useEffect(() => {
    const el = hall.current;
    if (!el || calm || !window.matchMedia('(hover: hover)').matches) return;
    let f = 0;
    const move = (e: PointerEvent) => { cancelAnimationFrame(f); f = requestAnimationFrame(() => { el.style.setProperty('--x', (e.clientX / innerWidth - .5).toFixed(3)); el.style.setProperty('--y', (e.clientY / innerHeight - .5).toFixed(3)); }); };
    el.addEventListener('pointermove', move);
    return () => { cancelAnimationFrame(f); el.removeEventListener('pointermove', move); };
  }, [calm]);

  const wing = (by: -1 | 1) => {
    const s = side(by);
    if (!s || !onAt) return <span className="fr-wing" data-side={by} aria-hidden="true">{now?.photo && <img src={sized(now.photo, 640)} alt="" />}</span>;
    return <button type="button" className="fr-wing ck-keep-radius" data-side={by} aria-label={label?.(s.title)} onClick={() => onAt((at + by + n) % n)}>{s.photo && <img src={sized(s.photo, 640)} alt="" />}<i><Icon name={by < 0 ? 'left' : 'right'} size={30} /></i></button>;
  };
  return (
    <div ref={hall} className="fr" data-moving={moving || undefined} data-small={small || undefined}>
      <div className="fr-air" aria-hidden="true">
        {shows.map((s, i) => s.photo && <img key={s.id} src={sized(s.photo, 128)} alt="" data-on={i === at || undefined} />)}
        {!quiet && <><i /><i /><i /><i /><i /></>}
      </div>
      <div className="fr-set">
        {wing(-1)}
        <div className="fr-wall">
          {shows.map((s, i) => (Math.min(Math.abs(i - at), n - Math.abs(i - at)) < 2 || n < 4) && s.photo && (
            <span key={s.id} className="fr-pic" data-on={i === at || undefined}><img src={sized(s.photo, 640)} alt="" aria-hidden="true" /><img src={sized(s.photo, 1200)} alt="" fetchPriority={i === at ? 'high' : undefined} /></span>
          ))}
          <i className="fr-leds" aria-hidden="true" />
          {over && <div className="fr-over">{over}</div>}
        </div>
        {wing(1)}
      </div>
      <i className="fr-floor" aria-hidden="true" />
      {!quiet && <div className="fr-crowd" aria-hidden="true"><i /></div>}
      {!quiet && <div className="fr-hands" aria-hidden="true"><i /><span>{now?.photo ? <img key={now.id} src={sized(now.photo, 640)} alt="" /> : over}</span></div>}
      {children && <div className="fr-text"><div className="ln-in">{children}</div></div>}
    </div>
  );
}
