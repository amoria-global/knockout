'use client';
import { line as lineNow } from '@/lib/media/line';
import '../components/drift.css';
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { useCopy } from './copy';
import { PauseIcon } from './Hero';
import { useCalm, useSeen } from './hooks';
import Title from './Title';

const SHOWS = ['wedding', 'birthday', 'concert'] as const;
type Show = (typeof SHOWS)[number];
/** One clock drives all three screens: the phone writes, sends, the TV shows it, and the laptop fills with photos. */
const BEAT = 700, LOOP = 14, SEND = 4, FIRST_PHOTO = 6;

export default function Screens() {
  const c = useCopy();
  const calm = useCalm();
  const scene = useRef<HTMLDivElement>(null);
  const near = useSeen(scene, { margin: '300px', once: true });
  const drawn = useSeen(scene, { threshold: 0.3, once: true });
  const seen = useSeen(scene, { threshold: 0.15 });
  const [show, setShow] = useState<Show>('wedding');
  const [paused, setPaused] = useState(false);
  const [beat, setBeat] = useState(0);
  const [mine, setMine] = useState<{ n: number; text: string } | null>(null);
  const run = seen && !paused && !calm;
  const s = c.screens;
  const lines = s.wishes[show];
  const round = Math.floor(beat / LOOP), at = calm ? LOOP - 1 : beat % LOOP;
  const line = lines[round % lines.length];
  const typed = line.slice(0, Math.ceil((line.length * Math.min(at + 1, SEND)) / SEND));
  const photos = Math.max(2, Math.min(8, at - FIRST_PHOTO + 3));

  useEffect(() => {
    if (!run) return;
    const t = window.setInterval(() => setBeat((b) => b + 1), BEAT);
    return () => window.clearInterval(t);
  }, [run]);
  useEffect(() => {
    scene.current?.querySelectorAll('video').forEach((v) => { if (run) void v.play().catch(() => {}); else v.pause(); });
  }, [run, show, near]);
  useEffect(() => {
    if (!mine) return;
    const t = window.setTimeout(() => setMine(null), 4500);
    return () => window.clearTimeout(t);
  }, [mine]);

  const choose = (k: Show) => { setShow(k); setBeat(0); setMine(null); };
  // The three screens stand at different depths, so they part a little as the eye moves.
  const lean = (e: PointerEvent<HTMLDivElement>) => {
    if (calm || e.pointerType !== 'mouse') return;
    const b = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--lx', String(((e.clientX - b.left) / b.width - 0.5) * 2));
    e.currentTarget.style.setProperty('--ly', String(((e.clientY - b.top) / b.height - 0.5) * 2));
  };

  return (
    <section className="ln-screens" aria-labelledby="ln-screens-title">
      <div className="ln-in ln-screens-top">
        <div>
          <Title id="ln-screens-title" text={s.title} />
          <p>{s.line}</p>
        </div>
        <div className="ln-seg" role="group" aria-label={s.pick}>
          {SHOWS.map((k) => <button key={k} type="button" aria-pressed={show === k} onClick={() => choose(k)}>{s.shows[k]}</button>)}
        </div>
      </div>
      <div ref={scene} className="sc" data-drawn={drawn || calm || undefined} data-show={show} onPointerMove={lean} role="group" aria-label={s.scene}>
        <div className="sc-light" aria-hidden="true" />

        <div className="dv dv-tv">
          <div className="dv-screen">
            <video key={show} src={near && !calm && lineNow() !== 'saving' ? `/landing/tv-${show}.mp4` : undefined} data-drift={(near && lineNow() === 'saving') || undefined} poster={near ? `/landing/tv-${show}.webp` : undefined} muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1} />
            <div className="tv-bar"><b className="tv-live"><i />{c.now.live}</b><span>{s.events[show]}</span></div>
            <p className="tv-word" key={`w-${show}`} aria-hidden="true">{s.words[show]}</p>
            <div className="tv-wishes">
              {at >= SEND && at < LOOP - 1 && <p key={beat - at} className="tv-wish"><b>{s.from}</b>{line}</p>}
              {mine && <p key={`m${mine.n}`} className="tv-wish tv-mine"><b>{c.live.you}</b>{mine.text}</p>}
            </div>
            <Wire kind="tv" />
          </div>
          <div className="tv-foot" aria-hidden="true" />
        </div>

        <Laptop className="sc-lap">
          <div className="al" data-n={photos}>
            <header><img src="/logo-192.png" alt="" width={40} height={40} /><b>{s.album[show]}</b><span role="status" aria-live="off">{s.photos(photos)}</span></header>
            <ul>{Array.from({ length: 8 }, (_, i) => <li key={`${show}-${i}`} data-in={i < photos || undefined}>{near && <img src={`/landing/sc-${show}-${i}.webp`} alt="" width={220} height={220} loading="lazy" decoding="async" />}</li>)}</ul>
          </div>
          <Wire kind="lap" />
        </Laptop>

        <div className="dv dv-ph">
          <div className="dv-screen">
            <div className="ph">
              <div className="ph-pic">{near && <img key={show} src={`/landing/tv-${show}.webp`} alt="" width={960} height={540} />}<b className="tv-live"><i />{c.now.live}</b></div>
              <p className="ph-h">{s.send}</p>
              <p className="ph-box">{typed}<i data-off={at >= SEND || undefined} /></p>
              <button type="button" data-hit={at === SEND || undefined} onClick={() => setMine((m) => ({ n: (m?.n ?? 0) + 1, text: line }))}>{at >= SEND && at < SEND + 3 ? s.sent : s.button}</button>
            </div>
            <Wire kind="ph" />
          </div>
        </div>
        <button type="button" className="ln-pause sc-pause" aria-pressed={paused} aria-label={paused ? c.play : c.pause} onClick={() => setPaused(!paused)}><PauseIcon paused={paused} /></button>
      </div>
      <p className="ln-in sc-book"><b>{s.book}.</b> {s.bookLine}</p>
      <p className="ln-in ln-fine sc-note">{s.note}</p>
    </section>
  );
}

/** The laptop body, used here and for the photographer's dashboard. */
export function Laptop({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`dv dv-lap ${className}`}>
      <div className="dv-screen">{children}</div>
      <div className="lap-base" aria-hidden="true"><i /></div>
    </div>
  );
}

/** The plan of each screen, drawn in a second and gone. Kept from the old home page, where it stayed for pages. */
function Wire({ kind }: { kind: 'tv' | 'lap' | 'ph' }) {
  const box = kind === 'ph' ? '0 0 90 190' : '0 0 320 180';
  const d = kind === 'tv' ? 'M10 10H70V24H10ZM80 10H180V24H80ZM10 120H150V140H10ZM10 148H110V166H10ZM210 60H300V120H210Z'
    : kind === 'lap' ? 'M8 8H312V28H8ZM8 38H78V100H8ZM86 38H156V100H86ZM164 38H234V100H164ZM242 38H312V100H242ZM8 108H78V170H8ZM86 108H156V170H86ZM164 108H234V170H164ZM242 108H312V170H242Z'
      : 'M6 14H84V70H6ZM6 80H60V90H6ZM6 98H84V138H6ZM6 148H84V170H6Z';
  return <svg className="dv-wire" viewBox={box} preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d={d} /></svg>;
}
