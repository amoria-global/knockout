'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useCalm, useSeen } from '../landing/hooks';
import type { ExploreCopy } from './copy';
import type { ExploreItem } from './exploreApi';
import Icon from './Icon';

const GAP = 14;
const mod = (a: number, n: number) => ((a % n) + n) % n;
const shape = (it: ExploreItem) => Math.min(1.6, Math.max(0.62, it.aspectRatio || 0.8));

/**
 * The wall without an end: columns of real photos from the shop that drift past each other and can be dragged any way. A few photos or a
 * few thousand, it is always full, because every column starts again where it stops. Only the columns move, one transform each. It is for
 * the eye and the hand; the same photos stand in the list below for the keyboard and for screen readers.
 */
export default function Field({ items, c, onOpen }: { items: ExploreItem[]; c: ExploreCopy; onOpen: (from: HTMLElement | null, it: ExploreItem) => void }) {
  const calm = useCalm();
  const box = useRef<HTMLDivElement>(null), seen = useSeen(box);
  const [stopped, setStopped] = useState(false);
  const [size, setSize] = useState({ w: 1366, h: 420 });
  const at = useRef({ x: 0, y: 0, t: 0, vx: 0, vy: 0 }), hand = useRef<{ x: number; y: number; moved: boolean; id: number } | null>(null), wake = useRef(() => {});

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const tile = Math.round(Math.min(232, Math.max(128, size.w * 0.158))), count = Math.max(4, Math.ceil(size.w / (tile + GAP)) + 2);
  // Every column has all the photos in an order of its own, often enough to be taller than the window plus one round.
  const columns = useMemo(() => Array.from({ length: count }, (_, n) => {
    const few = items.slice(0, 30), step = [1, 3, 5, 7, 9, 11, 13].filter((k) => few.length % k !== 0 || k === 1)[n % 3] ?? 1;
    const own = few.map((_, i) => few[(n * 5 + i * step) % few.length]);
    const kept = [...new Set(own)].length === few.length ? own : few;
    // A handful per column is plenty for the eye and keeps the page light.
    const part = kept.slice(0, Math.min(kept.length, 7)), round = part.reduce((h, it) => h + tile / shape(it) + GAP, 0);
    return { part, round, times: Math.ceil(size.h / Math.max(1, round)) + 1, drift: (n % 2 ? -1 : 1) * (9 + (n % 3) * 4), from: (n * 137) % Math.max(1, round) };
  }), [items, count, tile, size.h]);

  useEffect(() => {
    const el = box.current;
    if (!el || !items.length) return;
    const cols = [...el.querySelectorAll<HTMLElement>('.xf-col')], wide = count * (tile + GAP);
    let raf = 0, last = 0, dead = false;
    const place = () => {
      const p = at.current;
      cols.forEach((col, n) => {
        const k = columns[n];
        if (!k) return;
        const x = mod(n * (tile + GAP) + p.x, wide) - tile - GAP, y = -mod(k.from - p.y + p.t * k.drift, k.round);
        col.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      });
    };
    const tick = (now: number) => {
      raf = 0;
      if (dead) return;
      const dt = Math.min(50, now - (last || now)) / 1000, p = at.current;
      last = now;
      if (!hand.current?.moved) {
        p.x += p.vx * dt; p.y += p.vy * dt;
        const slow = Math.exp(-dt * 2.6);
        p.vx *= slow; p.vy *= slow;
      }
      const drifting = !stopped && !calm && seen && !document.hidden;
      if (drifting) { p.t += dt; p.x -= 7 * dt; }
      place();
      if (drifting || hand.current?.moved || Math.hypot(p.vx, p.vy) > 4) go();
      else last = 0;
    };
    const go = () => { if (!raf && !dead) raf = requestAnimationFrame(tick); };
    wake.current = go;
    place();
    go();
    document.addEventListener('visibilitychange', go);
    return () => { dead = true; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', go); };
  }, [columns, count, tile, items.length, stopped, calm, seen]);

  const speed = useRef({ x: 0, y: 0, at: 0 });
  return (
    <div className="xf" aria-hidden={items.length ? undefined : true}>
      <div ref={box} className="xf-room" aria-hidden="true"
        onPointerDown={(e) => { if (e.button) return; hand.current = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId }; at.current.vx = at.current.vy = 0; speed.current = { x: 0, y: 0, at: performance.now() }; }}
        onPointerMove={(e) => {
          const h = hand.current;
          if (!h) return;
          const dx = e.clientX - h.x, dy = e.clientY - h.y;
          if (!h.moved && Math.hypot(dx, dy) < 6) return;
          if (!h.moved) { h.moved = true; box.current?.setPointerCapture(h.id); box.current?.setAttribute('data-hand', ''); }
          const now = performance.now(), dt = Math.max(8, now - speed.current.at) / 1000;
          speed.current = { x: speed.current.x * 0.6 + (dx / dt) * 0.4, y: speed.current.y * 0.6 + (dy / dt) * 0.4, at: now };
          at.current.x += dx; at.current.y += dy; h.x = e.clientX; h.y = e.clientY;
          wake.current();
        }}
        onPointerUp={(e) => {
          const h = hand.current;
          hand.current = null;
          box.current?.removeAttribute('data-hand');
          if (h?.moved) { const still = performance.now() - speed.current.at > 90; at.current.vx = still ? 0 : speed.current.x; at.current.vy = still ? 0 : speed.current.y; wake.current(); return; }
          const el = (e.target as HTMLElement).closest<HTMLElement>('[data-id]'), it = items.find((i) => i.id === el?.dataset.id);
          if (it) onOpen(null, it);
        }}
        onPointerCancel={() => { hand.current = null; box.current?.removeAttribute('data-hand'); }}>
        {items.length > 0 && columns.map((k, n) => (
          <div key={n} className="xf-col" style={{ width: tile }}>
            {Array.from({ length: k.times }, (_, r) => k.part.map((it, i) => (
              <span key={`${r}-${it.id}`} data-id={it.id} style={{ height: tile / shape(it) }}>{it.thumbnailUrl && <img src={it.thumbnailUrl} alt="" draggable={false} decoding="async" loading={r === 0 && i < 3 ? 'eager' : 'lazy'} fetchPriority={r === 0 && i < 2 && n > 0 && n < 4 ? 'high' : undefined} />}</span>
            )))}
          </div>
        ))}
      </div>
      {items.length > 0 && (
        <div className="xf-hint">
          <span aria-hidden="true">{c.drag}</span>
          {!calm && <button type="button" aria-label={stopped ? c.go : c.stop} onClick={() => setStopped(!stopped)}><Icon name={stopped ? 'play' : 'pause'} size={16} solid={stopped} /></button>}
        </div>
      )}
    </div>
  );
}
