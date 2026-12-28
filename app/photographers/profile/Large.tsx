'use client';
import { useEffect, useRef } from 'react';
import Icon from '../../explore/Icon';
import { sized } from '../../user/photographers/crop';
import type { ProfileCopy } from './copy';

export interface Shot { src: string; /** A small one that is on the page already, shown until the large one is there. */ thumb?: string; title: string; text?: string; year?: string }

/** One photo with the lights down: arrows and a swipe go on, Escape goes back to the page where it was. */
export default function Large({ shots, at, setAt, onClose, c }: { shots: Shot[]; at: number; setAt: (i: number) => void; onClose: () => void; c: ProfileCopy }) {
  const box = useRef<HTMLDivElement>(null), from = useRef<number | null>(null), n = shots.length, s = shots[at], live = useRef({ at, n, setAt, onClose });
  useEffect(() => { live.current = { at, n, setAt, onClose }; });
  const go = (by: number) => setAt((at + by + n) % n);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null, was = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    box.current?.focus({ preventScroll: true });
    const keys = (e: KeyboardEvent) => {
      const l = live.current;
      if (e.key === 'Escape') l.onClose(); else if (e.key === 'ArrowRight' && l.n > 1) l.setAt((l.at + 1) % l.n); else if (e.key === 'ArrowLeft' && l.n > 1) l.setAt((l.at - 1 + l.n) % l.n);
      else if (e.key === 'Tab') { const all = [...(box.current?.querySelectorAll<HTMLElement>('button') ?? [])], i = all.indexOf(document.activeElement as HTMLElement); all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus(); } else return;
      e.preventDefault();
    };
    document.addEventListener('keydown', keys);
    return () => { document.removeEventListener('keydown', keys); document.body.style.overflow = was; opener?.focus?.({ preventScroll: true }); };
  }, []);
  return (
    <div ref={box} className="pho-large" role="dialog" aria-modal="true" aria-label={s.title} tabIndex={-1}>
      <div className="pho-large-room" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} onPointerDown={(e) => { from.current = e.clientX; }} onPointerUp={(e) => { const d = from.current === null ? 0 : e.clientX - from.current; from.current = null; if (n > 1 && Math.abs(d) > 50) go(d < 0 ? 1 : -1); }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {s.thumb && <img key={s.thumb} src={s.thumb} alt="" draggable={false} data-first="" />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={s.src} src={sized(s.src, 1920)} alt={s.title} draggable={false} onError={(e) => { if (e.currentTarget.src !== s.src) e.currentTarget.src = s.src; }} />
      </div>
      <footer><p aria-live="polite"><b>{s.title}</b>{s.year && !s.title.includes(s.year) ? ` ${s.year}` : ''} <span>{n > 1 ? c.of(at + 1, n) : ''}</span></p>{s.text && <p className="pho-large-text">{s.text}</p>}</footer>
      {n > 1 && <><button type="button" data-side="left" onClick={() => go(-1)} aria-label={c.prevPic}><Icon name="left" size={26} /></button><button type="button" data-side="right" onClick={() => go(1)} aria-label={c.nextPic}><Icon name="right" size={26} /></button></>}
      <button type="button" data-side="close" onClick={onClose} aria-label={c.close}><Icon name="close" size={22} /></button>
    </div>
  );
}
