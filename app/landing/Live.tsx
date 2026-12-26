'use client';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useCopy } from './copy';
import Film from './Film';
import Notes from './Notes';
import Title from './Title';
import { PauseIcon } from './Hero';
import { useCalm, useSeen } from './hooks';
import { KINDS, player, type Kind } from './kinds';

interface Rising { id: number; text: string; mine: boolean; heart: boolean; x: number; /** Which of the two streams it was sent to. */ side: 0 | 1 }

/** The player somebody far away is looking at: two films with a line between them to drag, and wishes that rise over the picture. */
export default function Live() {
  const c = useCopy();
  const calm = useCalm();
  const box = useRef<HTMLDivElement>(null);
  const near = useSeen(box, { margin: '300px', once: true });
  const seen = useSeen(box, { threshold: 0.2 });
  const [paused, setPaused] = useState(false);
  const [on, setOn] = useState<[Kind, Kind]>(['wedding', 'concert']);
  const [split, setSplit] = useState(58);
  const [dragging, setDragging] = useState(false);
  const [wishes, setWishes] = useState<Rising[]>([]);
  const next = useRef(1);
  const run = seen && !paused && !calm;
  /** The visitor's own wish goes to the stream they gave more room. */
  const wide = split >= 50 ? 0 : 1;

  useEffect(() => {
    box.current?.querySelectorAll('video').forEach((v) => { if (run) void v.play().catch(() => {}); else v.pause(); });
  }, [run, near, on]);

  const rise = useCallback((text: string, mine: boolean, side: 0 | 1, heart = false) => {
    const id = next.current++;
    setWishes((w) => [...w.slice(-7), { id, text, mine, heart, x: heart ? 20 + ((id * 37) % 55) : 0, side }]);
    // Still people get the wish too; it just does not float away, so it is taken down by the clock.
    window.setTimeout(() => setWishes((w) => w.filter((v) => v.id !== id)), heart ? 2600 : 5200);
  }, []);
  const others = c.live.others;
  useEffect(() => {
    if (!run) return;
    let i = 0;
    const t = window.setInterval(() => { rise(others[i % others.length], false, (i % 2) as 0 | 1); i++; }, 2900);
    return () => window.clearInterval(t);
  }, [run, others, rise]);

  // The chosen event takes the wider side, so it is always the one you see; the other one stays next to it.
  const play = (k: Kind) => setOn(([a, b]) => (a === k || b === k ? [b, a] : split >= 50 ? [k, b] : [a, k]));

  const move = (e: PointerEvent) => {
    const b = box.current!.getBoundingClientRect();
    setSplit(Math.round(Math.min(92, Math.max(8, ((e.clientX - b.left) / b.width) * 100)) * 10) / 10);
  };
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowLeft: -4, ArrowDown: -4, ArrowRight: 4, ArrowUp: 4 }[e.key];
    if (e.key === 'Home') setSplit(8); else if (e.key === 'End') setSplit(92); else if (by) setSplit((s) => Math.min(92, Math.max(8, s + by))); else return;
    e.preventDefault();
  };

  return (
    <section id="live" className="ln-live" aria-labelledby="ln-live-title">
      <div className="ln-live-in">
        <div className="ln-live-say">
          <Title id="ln-live-title" text={c.live.title} />
          <p>{c.live.line}</p>
          <div className="ln-wish" role="group" aria-label={c.live.screen}>
            <span>{c.live.screen}</span>
            {KINDS.map((k) => <button key={k} type="button" className="ln-chip ln-chip-dark" aria-pressed={on.includes(k)} onClick={() => play(k)}>{c.events[k]}</button>)}
          </div>
          <div className="ln-wish" role="group" aria-label={c.live.send}>
            <span>{c.live.send}</span>
            {c.live.wishes.map((w) => <button key={w} type="button" className="ln-chip ln-chip-dark" onClick={() => rise(w, true, wide)}>{w}</button>)}
            <button type="button" className="ln-chip ln-chip-dark ln-chip-heart" aria-label={c.live.heart} onClick={() => rise('', true, wide, true)}><Heart /></button>
          </div>
          <a className="ln-btn ln-btn-2 ln-btn-white" href="/user/events">{c.live.cta}</a>
        </div>
        <figure className="ln-player-wrap">
          <div
            ref={box}
            className="ln-player"
            data-drag={dragging || undefined}
            style={{ '--split': `${split}%` } as React.CSSProperties}
            onPointerDown={(e) => { if ((e.target as Element).closest('button')) return; e.currentTarget.setPointerCapture(e.pointerId); setDragging(true); if (e.pointerType === 'mouse') move(e); }}
            onPointerMove={(e) => { if (dragging) move(e); }}
            onPointerUp={() => setDragging(false)}
            onPointerCancel={() => setDragging(false)}
          >
            <Film key={`r-${on[1]}`} src={near ? `${player(on[1])}.mp4` : undefined} poster={`${player(on[1])}.webp`} />
            <div className="ln-cut"><Film key={`l-${on[0]}`} src={near ? `${player(on[0])}.mp4` : undefined} poster={`${player(on[0])}.webp`} /></div>
            <span className="ln-side ln-side-l" data-low={split < 26 || undefined}>{c.events[on[0]]}</span>
            <span className="ln-side ln-side-r" data-low={split > 74 || undefined}>{c.events[on[1]]}</span>
            <div className="ln-line">
              <div role="slider" tabIndex={0} aria-label={c.live.slider} aria-valuemin={8} aria-valuemax={92} aria-valuenow={Math.round(split)} onKeyDown={keys}>
                <svg width="22" height="14" viewBox="0 0 22 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M7 1 1 7l6 6M15 1l6 6-6 6" /></svg>
              </div>
            </div>
            {([0, 1] as const).map((side) => (
              <div key={side} className="ln-rise" data-side={side} aria-live="off">
                {wishes.filter((w) => w.side === side).map((w) => w.heart
                  ? <span key={w.id} className="ln-heart" style={{ left: `${w.x}%` }}><Heart /></span>
                  : <span key={w.id} className="ln-say" data-mine={w.mine || undefined}>{w.mine && <b>{c.live.you}</b>}{w.text}</span>)}
              </div>
            ))}
            <button type="button" className="ln-pause ln-pause-in" aria-pressed={paused} aria-label={paused ? c.play : c.pause} onClick={() => setPaused(!paused)}><PauseIcon paused={paused} /></button>
          </div>
          <figcaption><span>{c.live.split}</span><span>{c.live.demo}</span></figcaption>
        </figure>
      </div>
      <Notes className="ln-in" list={c.live.notes} to={['#ask', '#where', '/get-app']} />
      <p className="ln-in ln-after">{c.live.host} <a href="#plan">{c.live.plan}</a></p>
    </section>
  );
}

function Heart() {
  return <svg width="20" height="18" viewBox="0 0 20 18" aria-hidden="true" fill="currentColor"><path d="M10 17.3 1.8 9.4A5 5 0 0 1 8.9 2.3L10 3.4l1.1-1.1a5 5 0 0 1 7.1 7.1z" /></svg>;
}
