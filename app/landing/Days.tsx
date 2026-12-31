'use client';
import { line } from '@/lib/media/line';
import '../components/drift.css';
import { useEffect, useRef, useState } from 'react';
import { useCopy } from './copy';
import Notes from './Notes';
import Title from './Title';
import { PauseIcon } from './Hero';
import { useCalm, useSeen } from './hooks';
import { film, KINDS, still, type Kind } from './kinds';

/** Every kind of day, as words to run a finger down. The picture beside them comes into focus on the one you stop at. */
export default function Days() {
  const c = useCopy();
  const calm = useCalm();
  const box = useRef<HTMLDivElement>(null);
  const near = useSeen(box, { margin: '200px', once: true });
  const seen = useSeen(box);
  const [kind, setKind] = useState<Kind>('graduation');
  const [paused, setPaused] = useState(false);
  const run = seen && !paused && !calm;

  useEffect(() => {
    const v = box.current?.querySelector('video');
    if (!v) return;
    if (run) void v.play().catch(() => {}); else v.pause();
  }, [run, kind, near]);

  return (
    <section id="plan" className="ln-days" aria-labelledby="ln-days-title">
      <div className="ln-in ln-days-in">
        <div className="ln-days-say">
          <Title id="ln-days-title" text={c.days.title} />
          <ul aria-label={c.days.pick}>
            {KINDS.map((k) => (
              <li key={k}>
                <button type="button" aria-pressed={kind === k} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setKind(k); }} onFocus={() => setKind(k)} onClick={() => setKind(k)}>{c.events[k]}</button>
              </li>
            ))}
          </ul>
        </div>
        <div className="ln-days-see">
          <div ref={box} className="ln-days-pic">
            <video key={kind} src={near && !calm && line() !== 'saving' ? film(kind) : undefined} data-drift={(near && line() === 'saving') || undefined} poster={near ? still(kind) : undefined} muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1} />
            <button type="button" className="ln-pause ln-pause-in" aria-pressed={paused} aria-label={paused ? c.play : c.pause} onClick={() => setPaused(!paused)}><PauseIcon paused={paused} /></button>
          </div>
          <p className="ln-days-line" aria-live="polite">{c.days.says[kind]}</p>
        </div>
        <div className="ln-days-end">
          <Notes list={c.days.notes} />
          <p>{c.days.other}</p>
          <a className="ln-text" href="#live">{c.days.formats}</a>
          <a className="ln-btn ln-btn-2 ln-btn-white" href={`/user/photographers${kind === 'wedding' ? '?category=wedding' : ''}`}>{c.days.cta}</a>
        </div>
      </div>
    </section>
  );
}
