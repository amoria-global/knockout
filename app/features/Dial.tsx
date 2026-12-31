'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { FEATURE_LIST, featurePath, type FeatureId } from '@/lib/features/list';
import { localPath } from '@/lib/i18n/paths';
import { PauseIcon } from '../landing/Hero';
import { useCalm, useSeen } from '../landing/hooks';
import Sign from './Sign';
import { SHORT } from './words/short';
import { useL } from './words/use';
import './dial.css';

const N = FEATURE_LIST.length, STEP = 360 / N, REST = 5200;
const at = (turn: number) => ((turn % N) + N) % N;
/** The short way round from one place on the dial to another. */
export function toward(turn: number, i: number): number {
  const d = at(i - turn);
  return turn + (d > N / 2 ? d - N : d);
}

/**
 * The mode dial of a camera. Its eight places are the eight features; the one at the mark is the scene beside it. It is turned by hand, by
 * the arrow keys or by choosing a name, and turns by itself until somebody touches it. Every scene is in the page, so that a search
 * engine finds all eight.
 */
export default function Dial({ first, here }: { first?: FeatureId; /** The feature whose page this is: it is not offered again. */ here?: FeatureId }) {
  const l = useL(), w = SHORT[l], calm = useCalm();
  const [turn, setTurn] = useState(Math.max(0, FEATURE_LIST.findIndex((f) => f.id === first)));
  const [was, setWas] = useState<number | null>(null), [still, setStill] = useState(false), [drag, setDrag] = useState(0);
  const box = useRef<HTMLDivElement>(null), disc = useRef<HTMLDivElement>(null), hold = useRef<{ from: number; moved: boolean; sum: number } | null>(null);
  const seen = useSeen(box, { threshold: 0.35 }), now = at(turn);

  const go = (next: number) => { if (at(next) !== now) setWas(now); setTurn(next); };
  useEffect(() => {
    if (!seen || still || calm) return;
    const t = window.setTimeout(() => { setWas(at(turn)); setTurn(turn + 1); }, REST);
    return () => window.clearTimeout(t);
  }, [seen, still, calm, turn]);

  const angle = (e: PointerEvent) => { const b = disc.current!.getBoundingClientRect(); return (Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2) * 180) / Math.PI; };
  const down = (e: PointerEvent<HTMLDivElement>) => { if (e.button) return; hold.current = { from: angle(e), moved: false, sum: 0 }; };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const h = hold.current;
    if (!h) return;
    const a = angle(e);
    let d = a - h.from;
    if (d > 180) d -= 360; else if (d < -180) d += 360;
    h.from = a; h.sum += d;
    if (!h.moved && Math.abs(h.sum) > 4) { h.moved = true; setStill(true); e.currentTarget.setPointerCapture(e.pointerId); }
    if (h.moved) setDrag(h.sum);
  };
  const up = () => {
    const h = hold.current;
    if (h?.moved) { go(turn - Math.round(h.sum / STEP)); setDrag(0); window.setTimeout(() => { hold.current = null; }, 0); } else hold.current = null;
  };
  const keys = (e: KeyboardEvent) => {
    const by = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!by) return;
    e.preventDefault(); setStill(true); go(turn + by);
    disc.current?.querySelectorAll('button')[at(turn + by)]?.focus({ preventScroll: true });
  };

  return (
    <div ref={box} className="fd">
      <div className="fd-plate">
        <div ref={disc} className="fd-disc" role="group" aria-label={w.dial} data-held={drag ? '' : undefined} style={{ '--turn': `${-turn * STEP + drag}deg` } as CSSProperties}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys}>
          <i className="fd-edge" aria-hidden="true" />
          <i className="fd-top" aria-hidden="true" />
          {FEATURE_LIST.map((f, i) => (
            <button key={f.id} type="button" className="ck-keep-radius" aria-pressed={i === now} tabIndex={i === now ? 0 : -1} style={{ '--a': `${i * STEP}deg` } as CSSProperties} onClick={() => { if (hold.current?.moved) return; setStill(true); go(toward(turn, i)); }}>
              <span>{w.names[f.id]}</span><Sign id={f.id} />
            </button>
          ))}
          <i className="fd-hub" aria-hidden="true" />
        </div>
        <i className="fd-mark" aria-hidden="true" />
      </div>
      <div className="fd-stage">
        {FEATURE_LIST.map((f, i) => (
          <article key={f.id} className="fd-scene" data-on={i === now || undefined} data-was={i === was && i !== now ? '' : undefined} inert={i !== now}>
            <img src={f.photo} alt="" style={{ objectPosition: f.at }} loading="lazy" decoding="async" draggable={false} />
            <div>
              <h3>{w.names[f.id]}</h3>
              <p>{w.lines[f.id]}</p>
              {f.id !== here && <Link className="ln-btn ln-btn-pink" href={localPath(featurePath(f.slug), l)} prefetch={false}>{w.open}<span className="ln-hear">: {w.names[f.id]}</span></Link>}
            </div>
          </article>
        ))}
        {!calm && <button type="button" className="ln-pause" aria-label={still ? w.start : w.stop} onClick={() => setStill(!still)}><PauseIcon paused={still} /></button>}
      </div>
    </div>
  );
}
