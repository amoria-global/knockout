'use client';
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { useCalm, useSeen } from '../landing/hooks';
import type { Cell } from './Album';
import type { FindCopy } from './copy';

const STAY = 5200;
/** How many prints can be seen behind the front one. */
const BEHIND = 3;

/** The light of the photo in front, on the whole room: a few pixels of it, drawn huge, so it costs nothing. */
function Glow({ src }: { src?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const pen = ref.current?.getContext('2d');
    if (!src || !pen) return;
    let frame = 0;
    const img = new Image();
    img.onload = () => {
      const from = performance.now(), { width, height } = pen.canvas;
      const step = (now: number) => {
        pen.globalAlpha = Math.min(1, (now - from) / 900) * 0.2 + 0.02;
        pen.drawImage(img, 0, 0, width, height);
        if (now - from < 1100) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };
    img.src = src;
    return () => { img.onload = null; cancelAnimationFrame(frame); };
  }, [src]);
  return <canvas ref={ref} className="fd-glow" width={8} height={8} aria-hidden="true" />;
}

/**
 * The photos of an album as large prints in a deck: the front one in full, the next ones waiting behind it. Swipe, press a waiting print,
 * use the arrows, or let it play. One photo or five hundred, it fills the room the same way.
 */
export default function Stage({ cells, ratioOf, stamp, sign, c, onOpen, onSeen, there, children, bar }: {
  cells: Cell[]; ratioOf: (x: Cell) => number; stamp: (url: string | undefined) => string | undefined; sign: string; c: FindCopy;
  onOpen: (x: Cell) => void; onSeen: (id: string, el: HTMLImageElement | null) => void; there: (id: string) => boolean; children: ReactNode; bar: (front: Cell) => ReactNode;
}) {
  const n = cells.length, calm = useCalm();
  const [at, setAt] = useState(0);
  const [gone, setGone] = useState<{ id: string; way: 1 | -1 } | null>(null);
  const [paused, setPaused] = useState(false);
  const [room, setRoom] = useState({ w: 0, h: 0 });
  const box = useRef<HTMLDivElement>(null), seen = useSeen(box, { threshold: 0.4 });
  const drag = useRef<{ x: number; by: number } | null>(null), moved = useRef(false);
  const front = cells[Math.min(at, n - 1)];

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setRoom({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const go = (way: 1 | -1, to = (at + way + n) % n) => {
    if (n < 2) return;
    setGone({ id: way === 1 ? cells[at].photo.id : cells[to].photo.id, way });
    setAt(to);
  };
  useEffect(() => { if (at >= n) setAt(0); }, [at, n]);
  useEffect(() => {
    if (!gone) return;
    const t = window.setTimeout(() => setGone(null), 460);
    return () => window.clearTimeout(t);
  }, [gone]);
  const playing = !paused && !calm && seen && n > 1;
  useEffect(() => {
    if (!playing) return;
    const t = window.setTimeout(() => { if (!document.hidden && !document.querySelector('[aria-modal="true"]')) go(1); }, STAY);
    return () => window.clearTimeout(t);
  });

  // Each print stands so that a strip of it shows beside the one before, whatever their shapes.
  const narrow = room.w < 620, strip = narrow ? 26 : Math.min(92, room.w * 0.1), behind = Math.min(BEHIND, n - 1);
  const size = (x: Cell) => { const r = ratioOf(x), w = Math.min(room.w - behind * strip - 8, room.h * r); return { w, h: w / r }; };
  // No taller than the tallest print can be at this width: wide photos on a phone leave no empty room above and under them.
  const need = Math.ceil((room.w - behind * strip) / Math.min(...cells.map(ratioOf), 9)) + 10;
  const order = Array.from({ length: Math.min(n, BEHIND + 2) }, (_, d) => cells[(at + d) % n]);
  const last = gone?.way === 1 ? cells.find((x) => x.photo.id === gone.id) : undefined;
  let edge = front ? size(front).w : 0;
  const total = edge + behind * strip, left = Math.max(0, (room.w - total) / 2);
  const placed = order.map((x, d) => {
    const s = size(x);
    if (d > 0 && d <= BEHIND) edge += strip;
    // Never wider than what stands before it plus its strip, or it would stick out on the other side.
    const scale = Math.min(1 - d * 0.085, edge / (s.w || 1));
    return { x, d, w: s.w, h: s.h, scale, right: left + edge };
  });
  if (last && !order.includes(last)) placed.push({ x: last, d: 0, ...size(last), scale: 1, right: left + size(last).w });

  const down = (e: PointerEvent) => { if (e.button) return; drag.current = { x: e.clientX, by: 0 }; moved.current = false; };
  const move = (e: PointerEvent) => {
    if (!drag.current || n < 2) return;
    drag.current.by = e.clientX - drag.current.x;
    if (Math.abs(drag.current.by) > 6 && !moved.current) { moved.current = true; box.current?.setPointerCapture(e.pointerId); box.current?.setAttribute('data-drag', ''); }
    if (moved.current) { box.current?.style.setProperty('--drag', `${drag.current.by}px`); box.current?.style.setProperty('--turn', `${drag.current.by / 45}deg`); }
  };
  const up = () => {
    const by = drag.current?.by ?? 0;
    drag.current = null;
    box.current?.removeAttribute('data-drag');
    box.current?.style.setProperty('--drag', '0px');
    box.current?.style.setProperty('--turn', '0deg');
    // The click that ends a swipe is not a press; the next one is.
    window.setTimeout(() => { moved.current = false; }, 0);
    if (Math.abs(by) > 56) { setPaused(true); go(by < 0 ? 1 : -1); }
  };
  const press = (x: Cell, d: number) => {
    if (moved.current) return;
    setPaused(true);
    if (d === 0) onOpen(x); else go(1, cells.indexOf(x));
  };

  return (
    <header className="fd">
      <Glow src={stamp(front?.photo.url)} />
      <div className="ln-in fd-in">
        <div className="fd-say">{children}</div>
        <div className="fd-show">
          <div ref={box} className="fd-deck" style={{ '--need': room.w ? `${need}px` : '999px' } as CSSProperties} role="group" aria-roledescription="carousel" aria-label={c.album.deck} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            {room.w > 0 && placed.map(({ x, d, w, h, scale, right }) => {
              const id = x.photo.id, leaving = gone?.way === 1 && gone.id === id, coming = gone?.way === -1 && gone.id === id && d === 0;
              return (
                <div key={id} className="fd-print" data-front={(d === 0 && !leaving) || undefined} data-leaving={leaving || undefined} data-coming={coming || undefined} data-on={x.order > 0 || undefined} data-there={there(id) || undefined}
                  style={{ width: w, height: h, zIndex: leaving ? 20 : 10 - d, '--x': `${right - w * (1 + scale) / 2}px`, '--s': scale, '--d': d, '--far': d > BEHIND ? 0 : 1 } as CSSProperties}>
                  <button type="button" className="ck-keep-radius" tabIndex={d === 0 ? 0 : -1} aria-hidden={d > 0 || undefined} onClick={() => press(x, d)} aria-label={`${c.album.view}: ${x.photo.alt}, ${c.viewer.of(at + 1, n)}`}>
                    <img src={stamp(x.photo.url)} alt="" draggable={false} fetchPriority={d === 0 ? 'high' : undefined} decoding="async" ref={(el) => onSeen(id, el)} onLoad={(e) => onSeen(id, e.currentTarget)} />
                    {x.locked && !x.photo.signed && <span className="fa-sign" aria-hidden="true">{sign}</span>}
                  </button>
                  {d === 0 && x.owned && <span className="fa-tag" data-owned="">{c.album.yours}</span>}
                </div>
              );
            })}
          </div>
          <div className="fd-bar">
            {n > 1 && (
              <div className="fd-nav">
                <button type="button" onClick={() => { setPaused(true); go(-1); }} aria-label={c.viewer.prev}><Arrow back /></button>
                <span aria-live={playing ? 'off' : 'polite'}>{c.viewer.of(at + 1, n)}</span>
                <button type="button" onClick={() => { setPaused(true); go(1); }} aria-label={c.viewer.next}><Arrow /></button>
                {!calm && <button type="button" aria-label={paused ? c.album.play : c.album.pause} onClick={() => setPaused(!paused)}><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d={paused ? 'M7 4.5v15l12-7.5z' : 'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z'} /></svg></button>}
              </div>
            )}
            <div className="fd-acts">{front && bar(front)}</div>
          </div>
        </div>
      </div>
    </header>
  );
}

export const Arrow = ({ back = false }) => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" style={back ? { transform: 'scaleX(-1)' } : undefined}><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>;
