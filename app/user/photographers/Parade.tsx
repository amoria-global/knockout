'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useCalm, useSeen } from '../../landing/hooks';
import type { PeopleCopy } from './copy';
import { cutTo, faceOf, groundOf, sized } from './crop';

export interface Passer { id: string; name: string; face: string | null; city: string; href: string }

const GAP = 12, SHAPE = 0.8;
const mod = (a: number, n: number) => ((a % n) + n) % n;

/**
 * Everybody at once: rows of portraits that pass by, each the other way than the one above it, and that a hand can push. All of our
 * photographers are in it, in the order of the day, so nobody has to be searched for to be seen. Only the rows move, one transform each.
 */
export default function Parade({ people, still, c }: { people: Passer[]; still: boolean; c: PeopleCopy }) {
  const calm = useCalm(), box = useRef<HTMLDivElement>(null), seen = useSeen(box, { margin: '120px' });
  const [size, setSize] = useState({ w: 1366, tile: 148, rows: 3 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => { const w = el.clientWidth; setSize({ w, tile: w < 768 ? 112 : w < 1500 ? 148 : 172, rows: 3 }); };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const rows = useMemo(() => Array.from({ length: size.rows }, (_, n) => people.filter((_, i) => i % size.rows === n)), [people, size.rows]);
  const at = useRef<number[]>([]), push = useRef({ row: -1, x: 0, by: 0, v: 0, t: 0, moved: false }), wake = useRef(() => {}), hush = useRef(-1);
  const pace = size.tile + GAP;

  useEffect(() => {
    const el = box.current;
    if (!el || !people.length) return;
    const lines = [...el.querySelectorAll<HTMLElement>('.pr-row > ul')];
    let raf = 0, last = 0, dead = false;
    const place = () => lines.forEach((l, n) => { const round = rows[n].length * pace; l.style.transform = `translate3d(${-mod(at.current[n] ??= n * 61, round)}px, 0, 0)`; });
    const tick = (now: number) => {
      raf = 0;
      if (dead) return;
      const dt = Math.min(50, now - (last || now)) / 1000, h = push.current, drift = !still && !calm && seen && !document.hidden;
      last = now;
      lines.forEach((_, n) => {
        if (h.row === n && h.moved) return;
        if (drift && hush.current !== n) at.current[n] += (n % 2 ? -1 : 1) * (26 + n * 5) * dt;
      });
      if (h.row < 0 && Math.abs(h.v) > 6) { at.current[h.by] -= h.v * dt; h.v *= Math.exp(-dt * 2.4); }
      place();
      if (drift || h.moved || Math.abs(h.v) > 6) go(); else last = 0;
    };
    const go = () => { if (!raf && !dead) raf = requestAnimationFrame(tick); };
    wake.current = go;
    place(); go();
    document.addEventListener('visibilitychange', go);
    return () => { dead = true; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', go); };
  }, [rows, pace, people.length, still, calm, seen]);

  return (
    <div ref={box} className="pr" style={{ '--t': `${size.tile}px` } as React.CSSProperties}>
      {rows.map((row, n) => {
        // The row begins again where it ends: a screenful of its first people stands behind the last.
        const again = Math.min(row.length, Math.ceil(size.w / pace) + 1);
        return (
          <div key={n} className="pr-row"
            onPointerEnter={(e) => { if (e.pointerType === 'mouse') hush.current = n; }} onPointerLeave={() => { hush.current = -1; }}
            onPointerDown={(e) => { if (e.button) return; push.current = { row: n, x: e.clientX, by: n, v: 0, t: performance.now(), moved: false }; }}
            onPointerMove={(e) => {
              const h = push.current;
              if (h.row !== n) return;
              const dx = e.clientX - h.x;
              if (!h.moved && Math.abs(dx) < 6) return;
              if (!h.moved) { h.moved = true; e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.setAttribute('data-hand', ''); }
              const t = performance.now(), dt = Math.max(8, t - h.t) / 1000;
              h.v = h.v * 0.6 + (dx / dt) * 0.4; h.t = t; h.x = e.clientX; at.current[n] -= dx;
              wake.current();
            }}
            onPointerUp={(e) => { const h = push.current; e.currentTarget.removeAttribute('data-hand'); if (performance.now() - h.t > 90) h.v = 0; h.row = -1; wake.current(); setTimeout(() => { h.moved = false; }, 0); }}
            onPointerCancel={(e) => { e.currentTarget.removeAttribute('data-hand'); push.current = { row: -1, x: 0, by: n, v: 0, t: 0, moved: false }; }}
            onClickCapture={(e) => { if (push.current.moved) { e.preventDefault(); e.stopPropagation(); } }}
            // Tab reaches everybody: whoever has the focus is brought into the window, and the row waits.
            onFocus={(e) => { const i = Number((e.target as HTMLElement).closest('li')?.dataset.i); if (!(e.target as HTMLElement).matches(':focus-visible') || Number.isNaN(i)) return; hush.current = n; e.currentTarget.scrollLeft = 0; at.current[n] = i * pace - Math.min(80, size.w / 4); wake.current(); }} onBlur={() => { hush.current = -1; }}>
            <ul>
              {[...row, ...row.slice(0, again)].map((p, i) => {
                const twin = i >= row.length, f = faceOf(p.face), ground = groundOf(p.face);
                return (
                  <li key={i} data-i={twin ? undefined : i} aria-hidden={twin || undefined}>
                    <a href={p.href} tabIndex={twin ? -1 : undefined} draggable={false} aria-label={c.open(p.name)} style={ground ? { background: ground } : undefined}>
                      {p.face && <img src={sized(p.face, 256)} alt="" data-logo={ground ? '' : undefined} style={f ? cutTo(f, SHAPE) : undefined} loading="lazy" decoding="async" draggable={false} onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
                      <span><b>{p.name}</b>{p.city}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
