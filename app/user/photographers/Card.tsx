'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Icon from '../../explore/Icon';
import type { PeopleCopy } from './copy';
import { cutTo, faceOf, groundOf, sized } from './crop';

export interface CardPerson { id: string; name: string; face: string | null; city: string; kinds: string[]; href: string; work: string[]; booked?: boolean; verified?: boolean; jobs?: number; rating?: number; reviews?: number; /** Where they work: at events, in a studio, or both. */ at?: 'events' | 'studio' | 'both' }

/** The list calls a card by this name when it is its turn to move. */
export const NEXT = 'pc-next';
const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** The frame is 4 wide and 5 high. */
const SHAPE = 0.8;

/**
 * One photographer: the face, large, and beside it the photos they took. When it is the card's turn, a photo grows out of its small print
 * until it fills the frame, then the next, and at last it goes back into the print and the face is there again. A mouse or a finger on a
 * print does the same at once. What the platform does not know (a rating, finished events, a check of the person) is not hinted at.
 */
export default function Card({ p, kept, onKeep, onBook, free, c, eager }: { p: CardPerson; kept: boolean; onKeep: () => void; onBook: () => void; free?: string; c: PeopleCopy; eager?: boolean }) {
  const [lost, setLost] = useState(false), [turned, setTurned] = useState(false);
  /** The photo on its way in or out, and the one it covers. */
  const [top, setTop] = useState<{ i: number; out?: boolean } | null>(null), [under, setUnder] = useState<number | null>(null);
  const now = useRef<number | null>(null), box = useRef<HTMLElement>(null), sheet = useRef<HTMLDivElement>(null), held = useRef(false), call = useRef(0);
  const look = top && !top.out ? top.i : null;

  const goTo = useCallback((n: number | null) => {
    const was = now.current, mine = ++call.current;
    if (n === was) return;
    const move = () => {
      if (mine !== call.current) return;
      now.current = n;
      if (n === null) { setUnder(null); setTop(was === null ? null : { i: was, out: true }); } else { setUnder(was); setTop({ i: n }); }
    };
    if (n === null) { move(); return; }
    // It moves when it is there: a frame that fills with nothing is worse than one that waits.
    const pic = new Image();
    pic.src = sized(p.work[n], 640);
    pic.decode().then(move, () => {});
  }, [p.work]);

  useBeforePaint(() => {
    const el = sheet.current, frame = el?.parentElement, print = top && frame?.querySelectorAll<HTMLElement>('.pc-work button')[top.i];
    if (!el || !frame || !top) return;
    const done = () => (top.out ? setTop(null) : setUnder(null));
    if (!print?.offsetWidth || !el.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { done(); return; }
    const a = frame.getBoundingClientRect(), b = print.getBoundingClientRect(), k = b.width / a.width, cut = (a.height - b.height / k) / 2;
    const small = { transform: `translate(${b.left - a.left}px, ${b.top - a.top - cut * k}px) scale(${k})`, clipPath: `inset(${cut}px 0 round ${7 / k}px)` }, whole = { transform: 'none', clipPath: 'inset(0px 0 round 0px)' };
    const run = el.animate(top.out ? [whole, small] : [small, whole], { duration: top.out ? 520 : 760, easing: 'cubic-bezier(.62, 0, .16, 1)', fill: 'both' });
    run.onfinish = done;
    return () => run.cancel();
  }, [top]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const next = () => { if (held.current) return; setTurned((t) => !t); if (p.work.length) { const n = now.current; goTo(n === null ? 0 : n + 1 < p.work.length ? n + 1 : null); } };
    el.addEventListener(NEXT, next);
    return () => el.removeEventListener(NEXT, next);
  }, [goTo, p.work.length]);

  const f = faceOf(p.face), ground = groundOf(p.face), letters = p.name.split(/\s+/).slice(0, 2).map((w) => Array.from(w)[0] ?? '').join('').toUpperCase();
  return (
    <article ref={box} className="pc" onPointerEnter={(e) => { if (e.pointerType === 'mouse') held.current = true; }} onPointerLeave={() => { if (held.current) { held.current = false; goTo(null); } }}>
      <div className="pc-frame" style={ground ? { background: ground } : undefined}>
        {p.face && !lost
          ? <img className="pc-face" data-logo={ground ? '' : undefined} src={sized(p.face, 640)} alt="" style={f ? cutTo(f, SHAPE) : undefined} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} onError={() => setLost(true)} />
          : <span className="pc-letters" aria-hidden="true">{letters}</span>}
        {under !== null && under !== top?.i && <div className="pc-large"><img src={sized(p.work[under], 640)} alt="" /></div>}
        {top && <div ref={sheet} key={top.i} className="pc-large"><img src={sized(p.work[top.i], 640)} alt="" /></div>}
        <a className="pc-open" href={p.href} aria-label={c.open(p.name)} />
        {(p.booked || free) && <span className="pc-day" data-booked={p.booked || undefined}>{p.booked ? c.booked : free}</span>}
        {p.work.length > 0 && (
          <span className="pc-work">
            {p.work.map((w, i) => <button key={w} type="button" className="ck-keep-radius" aria-label={`${c.works(p.name)}, ${i + 1}`} aria-pressed={look === i} onPointerEnter={(e) => e.pointerType === 'mouse' && goTo(i)} onClick={() => { held.current = true; goTo(look === i ? null : i); }}><img src={sized(w, 128)} alt="" loading="lazy" decoding="async" onError={(e) => { e.currentTarget.parentElement!.style.display = 'none'; }} /></button>)}
          </span>
        )}
        <button type="button" className="pc-heart" aria-pressed={kept} aria-label={kept ? c.unkeep(p.name) : c.keep(p.name)} onClick={onKeep}><Icon name="heart" solid={kept} /></button>
      </div>
      <div className="pc-say">
        <h3><a href={p.href}>{p.name}</a>{p.verified && <span className="pc-ok" role="img" aria-label={c.verified} title={c.verified}><Icon name="check" size={13} /></span>}</h3>
        <p className="pc-line" data-turned={(turned && p.at) || undefined}><span>{[p.city, p.kinds.slice(0, 2).map((k) => c.kindName(k)).join(', ')].filter(Boolean).join(' · ')}</span>{p.at && <span>{c.at[p.at]}</span>}</p>
        {!!p.reviews && !!p.rating && <p className="pc-rate" aria-label={c.rated(p.rating.toFixed(1), p.reviews)}><b aria-hidden="true">★ {p.rating.toFixed(1)}</b> ({p.reviews})</p>}
        {!!p.jobs && <p>{c.jobs(p.jobs)}</p>}
        <button type="button" className="pc-book" aria-label={c.bookWho(p.name)} onClick={onBook}>{c.book}</button>
      </div>
    </article>
  );
}
