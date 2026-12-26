'use client';
import Image from 'next/image';
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { money, type ExploreItem } from '../explore/exploreApi';
import { useCopy } from './copy';
import { useCalm, useSeen } from './hooks';
import Notes from './Notes';
import Title from './Title';

/** How deep the rope hangs at each clip. */
const SAG = [16, 34, 42, 36, 20, 30, 40, 32, 16];
const never = () => () => {};

/** The photos for sale, hung up to dry under the red light. They develop when somebody comes in, and swing when the line is moved. */
export default function Darkroom({ items }: { items: ExploreItem[] }) {
  const c = useCopy(), calm = useCalm();
  const line = useRef<HTMLUListElement>(null), rope = useRef<SVGSVGElement>(null);
  const seen = useSeen(line, { threshold: 0.35, once: true });
  const here = useSyncExternalStore(never, () => true, () => false);
  const [path, setPath] = useState('');
  const nudge = useRef<(i: number, by: number) => void>(() => {});

  useEffect(() => {
    const ul = line.current;
    if (!ul) return;
    const hung = [...ul.querySelectorAll<HTMLElement>('.dk-hang')];
    const tie = () => {
      rope.current?.style.setProperty('width', '0px');
      const at = hung.map((h, i) => [h.offsetLeft + h.offsetWidth / 2, SAG[i % SAG.length]]), end = ul.scrollWidth;
      let p = 'M0 4', px = 0, py = 4;
      for (const [x, y] of [...at, [end, 4]]) { p += `Q${((px + x) / 2).toFixed(0)} ${Math.max(py, y) + 5} ${x.toFixed(0)} ${y}`; px = x; py = y; }
      rope.current?.style.setProperty('width', `${end}px`);
      setPath(p);
    };
    const ro = new ResizeObserver(tie);
    ro.observe(ul);
    if (calm) return () => ro.disconnect();

    // Every print is a pendulum. They are only counted while one of them still swings.
    const s = hung.map(() => ({ a: 0, v: 0 }));
    let raf = 0, last = 0, on = false, y = window.scrollY, x = ul.scrollLeft;
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000 || 0.016); last = now;
      let alive = false;
      s.forEach((p, i) => {
        p.v += (-(34 + (i % 4) * 5) * p.a - 1.5 * p.v) * dt; p.a += p.v * dt;
        if (Math.abs(p.a) > 0.04 || Math.abs(p.v) > 0.3) alive = true; else p.a = p.v = 0;
        hung[i].style.transform = p.a ? `rotate(${p.a.toFixed(2)}deg)` : '';
      });
      raf = alive && on ? requestAnimationFrame(tick) : 0;
    };
    const push = (f: (i: number) => number) => {
      if (!on) return;
      s.forEach((p, i) => { p.v = Math.max(-46, Math.min(46, p.v + f(i))); });
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    };
    const down = () => { const by = window.scrollY - y; y = window.scrollY; if (Math.abs(by) < 400) push((i) => by * 0.05 * (i % 2 ? -1 : 1) * (0.7 + (i % 3) * 0.25)); };
    const along = () => { const by = ul.scrollLeft - x; x = ul.scrollLeft; push((i) => by * 0.16 * (0.8 + (i % 3) * 0.2)); };
    nudge.current = (i, by) => push((k) => (k === i ? by : 0));
    const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; y = window.scrollY; });
    io.observe(ul);
    window.addEventListener('scroll', down, { passive: true });
    ul.addEventListener('scroll', along, { passive: true });
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      window.removeEventListener('scroll', down); ul.removeEventListener('scroll', along);
      nudge.current = () => {};
    };
  }, [calm, items.length]);

  const slide = (by: number) => line.current?.scrollBy({ left: by * line.current.clientWidth * 0.8, behavior: calm ? 'auto' : 'smooth' });

  return (
    <div className="dk" data-wait={(here && !seen && !calm) || undefined}>
      <svg className="dk-lamp" viewBox="0 0 120 96" aria-hidden="true"><path d="M60 0V26" stroke="#3b1512" strokeWidth="4" /><path d="M40 26h40l16 34H24z" fill="#2a0c0a" /><path d="M24 60h72l-5 10H29z" fill="#ff5a43" /><path d="M34 60h52l-3 7H37z" fill="#ffd0bf" /></svg>
      <div className="ln-in dk-top">
        <div><Title as="h3" className="dk-title" text={c.now.explore} /><p>{c.now.exploreLine}</p></div>
        <span className="dk-go">
          <a className="ln-btn ln-btn-2 dk-open" href="/explore">{c.now.exploreAll}</a>
          <button type="button" aria-label={c.now.before} onClick={() => slide(-1)}><Chevron back /></button>
          <button type="button" aria-label={c.now.after} onClick={() => slide(1)}><Chevron /></button>
        </span>
      </div>
      <ul ref={line} className="dk-line" tabIndex={0} aria-label={c.now.exploreLine}>
        {items.map((it, i) => (
          <li key={it.id} className="dk-hang" style={{ marginTop: SAG[i % SAG.length], '--w': Math.min(1.5, Math.max(0.62, it.aspectRatio || 0.75)), '--i': i } as CSSProperties} onPointerEnter={(e) => nudge.current(i, e.movementX < 0 ? 16 : -16)}>
            <svg className="dk-peg" viewBox="0 0 16 34" aria-hidden="true"><rect x="2" y="0" width="5.4" height="34" rx="1.6" fill="#e0a878" /><rect x="8.6" y="0" width="5.4" height="34" rx="1.6" fill="#c98a5c" /><rect x="1" y="11" width="14" height="3.4" rx="1.4" fill="#6d5a55" /></svg>
            <a href={`/explore/${it.id}`} aria-label={[it.price?.amount != null && money(it.price.amount, it.price.currency), it.title, it.creator?.name && `${c.now.by} ${it.creator.name}`].filter(Boolean).join(', ')}>
              <span className="dk-pic"><Image src={it.thumbnailUrl!} alt="" fill sizes="340px" draggable={false} /></span>
              <span className="dk-note">{it.price?.amount != null && <b>{money(it.price.amount, it.price.currency)}</b>}{it.creator?.name && <small>{it.creator.name}</small>}</span>
            </a>
          </li>
        ))}
        <li className="dk-rope" aria-hidden="true"><svg ref={rope} width="0" height="60"><path d={path} /></svg></li>
      </ul>
      <Notes className="ln-in" list={c.now.notes} to={['/user/find-my-photos', '/explore/license', '/explore/license']} />
      <p className="ln-in ln-after">{c.now.license} <a href="#creators">{c.now.sell}</a></p>
    </div>
  );
}

const Chevron = ({ back = false }) => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" style={back ? { transform: 'scaleX(-1)' } : undefined}><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>;
