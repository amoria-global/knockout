'use client';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { money } from '../explore/exploreApi';
import { work, type Card } from './cards';
import { useCopy } from './copy';
import { useCalm, useSeen } from './hooks';

/**
 * A round gallery seen from its middle. Every photographer is one column of the wall. Whoever stands in front takes their pictures off the
 * wall and opens them for you. The wall is turned by dragging, by the ring, by the arrows or by choosing someone further along.
 */
const STEP = 14, OPEN = 15, RADIUS = 1000, BACK = 270, EDGE = 74;
const rad = (d: number) => (d * Math.PI) / 180;
/** With enough people the wall closes into a full circle; with a few it has two ends. */
const CIRCLE = 11;

type Spot = [x: number, y: number, z: number, turn: number, size: number];
/** Where a picture hangs: slot 0 is the middle row, 1 the upper, 2 the lower. */
const HUNG: Spot[] = [[0, 0, 0, 0, 1], [0, -290, 0, 0, 1], [0, 290, 0, 0, 1]];
/** Where the same picture goes when its photographer is in front: one large, the others open like the wings of an altar. */
const SHOWN: Spot[] = [[0, 0, 330, 0, 1.64], [352, 8, 200, -26, 1.12], [-352, 8, 200, 26, 1.12]];

/** How far person {@code i} is from the middle, the short way round. */
export function away(i: number, pos: number, n: number): number {
  if (n < CIRCLE) return i - pos;
  const d = (((i - pos) % n) + n) % n;
  return d > n / 2 ? d - n : d;
}
/** Where a column of the wall stands. */
export function column(off: number) {
  const near = Math.min(1, Math.abs(off)), turn = off * STEP + Math.sign(off) * near * OPEN, a = rad(turn);
  return { turn, x: RADIUS * Math.sin(a), z: -BACK + RADIUS * (1 - Math.cos(a)), hidden: Math.abs(turn) > EDGE, open: (1 - near) ** 2 * (1 + 2 * near) };
}
const wall = (off: number) => { const c = column(off); return `translate3d(${c.x.toFixed(1)}px,0,${c.z.toFixed(1)}px) rotateY(${(-c.turn).toFixed(2)}deg)`; };
const hang = (s: Spot) => `translate3d(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px,${s[2].toFixed(1)}px) rotateY(${s[3].toFixed(2)}deg) scale(${s[4].toFixed(3)})`;
const light = (off: number) => (0.5 + 0.5 * Math.max(0, 1 - Math.abs(off))).toFixed(3);
const spot = (slot: number, open: number): Spot => HUNG[slot].map((v, k) => v + (SHOWN[slot][k] - v) * open) as Spot;

export default function Gallery({ list, profile }: { list: Card[]; profile: (id: string) => string }) {
  const c = useCopy(), calm = useCalm(), n = list.length;
  const [picked, setPicked] = useState(0);
  const [shot, setShot] = useState(0);
  const [held, setHeld] = useState(false);
  const stage = useRef<HTMLDivElement>(null), world = useRef<HTMLDivElement>(null), ring = useRef<HTMLCanvasElement>(null);
  const cols = useRef<(HTMLButtonElement | null)[]>([]);
  const m = useRef({ pos: 0, to: 0, speed: 0, drag: null as null | { x: number; from: number; t: number; far: number }, lookX: 0, lookY: 0, eyeX: 0, eyeY: 0, raf: 0, last: 0, shot: 0, now: 0, at: new Map<Element, Spot>(), swept: false });
  // The wall is only hung when a visitor comes near; until then just the first photographer's pictures are in the page.
  const close = useSeen(stage, { margin: '900px 0px', once: true });
  const who = list[picked] ?? list[0];
  const shots = work(who).slice(0, 3);

  const drawRing = useCallback(() => {
    const cv = ring.current, g = cv?.getContext('2d');
    if (!cv || !g) return;
    const d = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight, pos = m.current.pos;
    if (cv.width !== Math.round(W * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    const step = W < 600 ? 17 : 9, R = W / 2, ends = n < CIRCLE;
    g.textAlign = 'center'; g.font = `700 15px ${getComputedStyle(cv).fontFamily}`;
    const first = Math.ceil((pos - 90 / step) * 10), end = Math.floor((pos + 90 / step) * 10);
    for (let t = first; t <= end; t++) {
      const a = (t / 10 - pos) * step, x = R + R * Math.sin(rad(a)), face = Math.cos(rad(a));
      if (face < 0.3) continue;
      // The grip of the ring, and above it the scale.
      g.fillStyle = `rgba(255,255,255,${0.16 * face})`; g.fillRect(x - 2.2 * face, H - 20, 4.4 * face, 14);
      if (ends && (t < 0 || t > (n - 1) * 10)) continue;
      const whole = t % 10 === 0;
      g.fillStyle = `rgba(255,255,255,${(whole ? 0.85 : 0.32) * face})`; g.fillRect(x - 0.6, H - 34 - (whole ? 5 : 0), 1.2, whole ? 11 : 6);
      if (whole) { const i = (((t / 10) % n) + n) % n; g.fillStyle = i === m.current.now ? '#fff' : `rgba(255,255,255,${0.62 * face})`; g.fillText(String(i + 1), x, 15); }
    }
  }, [n]);

  const paint = useCallback((dt: number) => {
    const s = m.current;
    let busy = false;
    const ease = calm ? 1 : 1 - Math.exp(-dt * 11);
    cols.current.forEach((el, i) => {
      if (!el) return;
      const off = away(i, s.pos, n), at = column(off);
      el.style.visibility = at.hidden ? 'hidden' : 'visible';
      if (at.hidden) return;
      el.style.transform = wall(off);
      el.style.setProperty('--lit', light(off));
      const pics = el.children, count = pics.length, turned = i === s.now ? s.shot : 0;
      for (let k = 0; k < count; k++) {
        const pic = pics[k] as HTMLElement, to = spot((k - turned + count) % count, at.open), was = s.at.get(pic) ?? to;
        const is = was.map((v, q) => v + (to[q] - v) * ease) as Spot;
        if (is.some((v, q) => Math.abs(v - to[q]) > (q === 4 ? 0.002 : 0.2))) busy = true;
        s.at.set(pic, is); pic.style.transform = hang(is);
      }
    });
    if (world.current) world.current.style.transform = `scale3d(var(--k),var(--k),var(--k)) rotateX(${(-s.eyeY * 3).toFixed(2)}deg) rotateY(${(s.eyeX * 5).toFixed(2)}deg)`;
    drawRing();
    return busy;
  }, [calm, drawRing, n]);

  const run = useCallback(() => {
    const s = m.current;
    if (s.raf) return;
    s.last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.04, Math.max(0.001, (now - s.last) / 1000)); s.last = now;
      if (!s.drag) {
        if (calm) { s.pos = s.to; s.speed = 0; } else { s.speed += ((s.to - s.pos) * 62 - s.speed * 14.5) * dt; s.pos += s.speed * dt; }
      }
      s.eyeX += (s.lookX - s.eyeX) * Math.min(1, dt * 5); s.eyeY += (s.lookY - s.eyeY) * Math.min(1, dt * 5);
      const at = Math.round(n < CIRCLE ? Math.min(n - 1, Math.max(0, s.pos)) : s.pos), i = ((at % n) + n) % n;
      if (i !== s.now) { s.now = i; s.shot = 0; setPicked(i); setShot(0); }
      const busy = paint(dt);
      const moving = s.drag || busy || Math.abs(s.to - s.pos) > 0.0008 || Math.abs(s.speed) > 0.002 || Math.abs(s.lookX - s.eyeX) > 0.002 || Math.abs(s.lookY - s.eyeY) > 0.002;
      s.raf = moving ? requestAnimationFrame(frame) : 0;
    };
    s.raf = requestAnimationFrame(frame);
  }, [calm, n, paint]);

  useEffect(() => {
    const el = stage.current, s = m.current;
    if (!el) return;
    // The first time it comes into view the wall swings round to its place.
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || s.swept) return;
      s.swept = true;
      if (!calm && n > 2 && !s.drag) { s.pos = s.to - Math.min(4, n - 1); if (n < CIRCLE) s.pos = Math.max(0, s.pos); }
      run();
    }, { threshold: 0.3 });
    const ro = new ResizeObserver(() => run());
    io.observe(el); ro.observe(el);
    return () => { io.disconnect(); ro.disconnect(); cancelAnimationFrame(s.raf); s.raf = 0; };
  }, [calm, n, run]);

  const go = (to: number) => { const s = m.current; s.to = n < CIRCLE ? Math.min(n - 1, Math.max(0, to)) : to; run(); };
  const by = (d: number) => go(Math.round(m.current.to) + d);
  const turnTo = (k: number) => { m.current.shot = k; setShot(k); run(); };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button || (e.target as Element).closest('a, .gl-say button, .gl-go')) return;
    const s = m.current;
    s.drag = { x: e.clientX, from: s.pos, t: e.timeStamp, far: 0 }; s.speed = 0; s.swept = true;
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = m.current, box = stage.current!.getBoundingClientRect();
    if (e.pointerType === 'mouse' && !calm) { s.lookX = ((e.clientX - box.left) / box.width) * 2 - 1; s.lookY = ((e.clientY - box.top) / box.height) * 2 - 1; run(); }
    if (!s.drag) return;
    const d = e.clientX - s.drag.x, before = s.pos;
    s.drag.far = Math.max(s.drag.far, Math.abs(d));
    if (s.drag.far < 6) return;
    if (!held) { setHeld(true); stage.current!.setPointerCapture(e.pointerId); }
    let pos = s.drag.from - d / (box.width < 768 ? 120 : 190);
    if (n < CIRCLE) pos = pos < 0 ? pos * 0.3 : pos > n - 1 ? n - 1 + (pos - n + 1) * 0.3 : pos;
    const dt = Math.max(8, e.timeStamp - s.drag.t) / 1000;
    s.speed = s.speed * 0.6 + ((pos - before) / dt) * 0.4; s.pos = pos; s.drag.t = e.timeStamp;
    run();
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const s = m.current, d = s.drag;
    if (!d) return;
    s.drag = null; setHeld(false);
    if (d.far >= 6) { if (e.timeStamp - d.t > 90) s.speed = 0; go(Math.round(s.pos + Math.max(-3, Math.min(3, s.speed * 0.16)))); return; }
    if (e.type === 'pointercancel') return;
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.gl-pic'), col = hit?.closest<HTMLElement>('.gl-col');
    if (!hit || !col) return;
    const i = Number(col.dataset.i), k = Number(hit.dataset.k);
    if (i !== s.now) go(Math.round(s.pos) + away(i, Math.round(s.pos), n));
    else if (k !== s.shot) turnTo(k);
    else window.location.assign(profile(list[i].id));
  };
  const key = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault(); by(d);
  };
  const ends = n < CIRCLE;

  return (
    <div ref={stage} className="gl" data-held={held || undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => { m.current.lookX = m.current.lookY = 0; run(); }} onKeyDown={key}>
      <div className="gl-glow" aria-hidden="true">{close && <Image key={shots[0]} src={shots[0]} alt="" fill sizes="64px" />}</div>
      <div className="gl-room">
        <div ref={world} className="gl-world" role="group" aria-label={c.book.sheet}>
          {list.map((p, i) => {
            const off = away(i, 0, n), near = Math.abs(away(i, picked, n)) <= (close ? 4.5 : 0);
            return (
              <button key={p.id} ref={(el) => { cols.current[i] = el; }} type="button" className="gl-col" data-i={i} aria-pressed={i === picked} aria-label={p.name}
                style={{ transform: wall(off), visibility: column(off).hidden ? 'hidden' : 'visible', '--lit': light(off) } as CSSProperties}
                onClick={(e) => { if (!e.detail) go(Math.round(m.current.to) + away(i, Math.round(m.current.to), n)); }}>
                {work(p).slice(0, 3).map((src, k) => (
                  <span key={src} className="gl-pic" data-k={k} style={{ transform: hang(spot(k, column(off).open)) }}>
                    {near && <Image src={src} alt="" fill sizes="(max-width: 767px) 240px, 420px" draggable={false} />}
                  </span>
                ))}
              </button>
            );
          })}
        </div>
      </div>
      <div className="gl-focus" key={`${who.id}${shot}`} data-held={held || undefined} aria-hidden="true"><i /><i /><i /><i /></div>
      <div className="gl-say">
        <div key={who.id} className="gl-name" aria-live="polite">
          <h3>{who.name}</h3>
          <p>
            {[who.city, (who.specialties ?? []).slice(0, 3).map((s) => c.book.kinds[s] ?? s).join(', ')].filter(Boolean).join(' · ')}
            {who.startingPrice && who.currency ? <b>{c.book.from} {money(who.startingPrice, who.currency)}</b> : null}
          </p>
        </div>
        <div className="gl-act">
          {shots.length > 1 && (
            <div className="gl-shots">
              {shots.map((s, k) => <button key={s} type="button" aria-pressed={shot === k} aria-label={`${c.book.photo(who.name)}, ${k + 1}`} onClick={() => turnTo(k)}><i /></button>)}
            </div>
          )}
          <a className="ln-btn ln-btn-2 gl-see" href={profile(who.id)}>{c.book.profile}</a>
        </div>
      </div>
      <div className="gl-ring">
        <button type="button" className="gl-go" aria-label={c.book.prev} disabled={ends && picked === 0} onClick={() => by(-1)}><Arrow back /></button>
        <canvas ref={ring} aria-hidden="true" />
        <button type="button" className="gl-go" aria-label={c.book.next} disabled={ends && picked === n - 1} onClick={() => by(1)}><Arrow /></button>
      </div>
    </div>
  );
}

const Arrow = ({ back = false }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" style={back ? { transform: 'scaleX(-1)' } : undefined}><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
