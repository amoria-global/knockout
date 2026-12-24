'use client';
import { useEffect, useRef, useState } from 'react';
import { useCopy } from './copy';
import { useCalm } from './hooks';
import { cover, createLens, type Lens } from './lens';

/** Where the faces are in the wide film, 0 to 1, marked every half second so the focus can follow people as they move. */
const DANCER = [[0.76, 0.43], [0.846, 0.41], [0.77, 0.4], [0.782, 0.355], [0.872, 0.2], [0.827, 0.21], [0.79, 0.31], [0.776, 0.31], [0.814, 0.29], [0.71, 0.4]];
const GROOMSMEN = [[0.55, 0.32], [0.513, 0.29], [0.455, 0.33], [0.626, 0.34], [0.554, 0.34], [0.526, 0.355], [0.577, 0.33], [0.526, 0.344], [0.6, 0.245], [0.558, 0.33]];
const FILMS = {
  wide: { w: 1560, h: 900, faces: [GROOMSMEN, DANCER] },
  // The tall film is the dancer alone, uncropped.
  tall: { w: 540, h: 960, faces: [DANCER.map(([x, y]) => [x * 3 - 2, (y * 900 + 12) / 924])] },
};
const HOLD = 3600;

export default function Hero() {
  const c = useCopy();
  const calm = useCalm();
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(false);
  const stop = paused || calm;
  const stopRef = useRef(stop);
  useEffect(() => { stopRef.current = stop; }, [stop]);

  useEffect(() => {
    const el = root.current, cv = canvas.current, vid = video.current;
    if (!el || !cv || !vid) return;
    const kind = window.matchMedia('(max-width: 767px)').matches ? 'tall' : 'wide';
    const film = FILMS[kind];
    let W = 0, H = 0, R = 0, raf = 0, face = 0, lens: Lens | null = null, onScreen = true, dead = false;
    let settled = false, steered = -HOLD, turn = 0, last = 0, lastVideo = -1, locked = false, still = 0;
    const at = { x: 0, y: 0 }, to = { x: 0, y: 0 };
    let open = 1;

    const faceAt = (i: number) => {
      const box = cover(W, H, film.w, film.h), track = film.faces[i % film.faces.length];
      const t = vid.currentTime * 2, k = Math.floor(t), p = track[k % track.length], q = track[(k + 1) % track.length];
      const fx = p[0] + (q[0] - p[0]) * (t - k), fy = p[1] + (q[1] - p[1]) * (t - k);
      return { x: Math.min(W - 24, Math.max(24, box.x + fx * box.w)), y: box.y + fy * box.h };
    };
    const ring = el.querySelector<HTMLElement>('.ln-ring')!, sharp = el.querySelector<HTMLElement>('.ln-sharp')!;
    // Written on the two things that move, not on the section, so the rest of the hero is not styled again on every frame.
    const place = () => {
      ring.style.transform = `translate3d(${(at.x - R).toFixed(1)}px, ${(at.y - R).toFixed(1)}px, 0)`;
      if (el.hasAttribute('data-film')) return;
      sharp.style.setProperty('--fx', `${at.x.toFixed(1)}px`);
      sharp.style.setProperty('--fy', `${at.y.toFixed(1)}px`);
    };
    const measure = () => {
      const fresh = W === 0;
      W = el.clientWidth; H = el.clientHeight; R = Math.min(W * 0.34, H * 0.26);
      el.style.setProperty('--fr', `${R.toFixed(0)}px`);
      if (fresh || performance.now() - steered > HOLD) Object.assign(to, faceAt(face));
      if (fresh) { Object.assign(at, to); place(); }
      lens?.size(W, H);
      lastVideo = -1;
    };

    const tick = (now: number) => {
      raf = 0;
      if (dead || !onScreen) return;
      // Thirty frames a second is as smooth as the film itself and leaves a phone half its time for everything else.
      if (kind === 'tall' && last && now - last < 30) { go(); return; }
      const dt = Math.min(50, now - (last || now)); last = now;
      const free = now - steered > HOLD;
      if (free && !stopRef.current && now > turn) {
        face += 1; turn = now + HOLD;
      }
      if (free && !stopRef.current) Object.assign(to, faceAt(face));
      const k = 1 - Math.exp(-dt / (free ? 260 : 70));
      const dx = to.x - at.x, dy = to.y - at.y, far = Math.hypot(dx, dy);
      at.x += dx * k; at.y += dy * k;
      // The lens hunts while it travels and bites when it arrives.
      const want = far > R * 0.7 ? 0.62 : 1;
      open += (want - open) * (1 - Math.exp(-dt / 160));
      still = far < R * 0.3 ? still + dt : 0;
      if (still > 140 !== locked) { locked = !locked; el.toggleAttribute('data-locked', locked); }
      if (far > 0.1) place();
      if (lens) {
        const fresh = vid.currentTime !== lastVideo && vid.currentTime > 0 && vid.readyState >= 2;
        if (fresh || far > 0.1 || Math.abs(want - open) > 0.003) lens.draw(vid, fresh, { x: at.x, y: at.y, r: R * (0.8 + 0.2 * open), open });
        if (fresh) {
          lastVideo = vid.currentTime;
          if (!el.hasAttribute('data-film')) el.setAttribute('data-film', '');
        }
      }
      // Without the film there is nothing to draw between two moves.
      if ((lens && !vid.paused) || far > 0.1 || still <= 140 || Math.abs(want - open) > 0.003) go();
      else if (!stopRef.current) window.setTimeout(go, Math.max(60, turn - now));
    };
    const go = () => { if (!raf && !dead && onScreen) raf = requestAnimationFrame(tick); };

    const steer = (e: PointerEvent) => {
      const b = el.getBoundingClientRect();
      to.x = e.clientX - b.left; to.y = e.clientY - b.top;
      steered = performance.now(); turn = steered + HOLD;
      go();
    };
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting; last = 0;
      if (onScreen && lens && !stopRef.current) void vid.play().catch(() => {});
      if (!onScreen) vid.pause();
      go();
    });
    const ro = new ResizeObserver(() => { measure(); go(); });
    measure();
    turn = performance.now() + HOLD;
    io.observe(el); ro.observe(el);
    el.addEventListener('pointermove', steer, { passive: true });
    el.addEventListener('pointerdown', steer, { passive: true });
    const wake = () => { if (settled) start(); go(); };
    el.addEventListener('lens-wake', wake);

    // The words and buttons are already working. The film starts at the first touch, or once the page has settled.
    const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    let begun = false;
    const start = () => {
      if (dead || saver || begun || stopRef.current) return; // somebody who wants stillness keeps the stills and the CSS lens
      begun = true;
      lens = createLens(cv);
      if (!lens) return;
      lens.size(W, H);
      vid.src = `/landing/hero-${kind}.mp4`;
      vid.load();
      void vid.play().catch(() => {});
      go();
    };
    let settle = 0;
    const onLoad = () => { settle = window.setTimeout(() => { settled = true; start(); }, 3000); };
    if (document.readyState === 'complete') onLoad(); else window.addEventListener('load', onLoad, { once: true });
    const first = ['pointermove', 'pointerdown', 'scroll'] as const;
    first.forEach((n) => window.addEventListener(n, start, { once: true, passive: true }));
    go();
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      io.disconnect(); ro.disconnect();
      window.removeEventListener('load', onLoad);
      window.clearTimeout(settle);
      first.forEach((n) => window.removeEventListener(n, start));
      el.removeEventListener('pointermove', steer);
      el.removeEventListener('pointerdown', steer);
      el.removeEventListener('lens-wake', wake);
      vid.pause();
      lens?.end();
    };
  }, []);

  useEffect(() => {
    const vid = video.current;
    if (!vid) return;
    if (stop) vid.pause(); else if (vid.src) void vid.play().catch(() => {});
    root.current?.dispatchEvent(new Event('lens-wake'));
  }, [stop]);

  return (
    <section ref={root} className="ln-hero" aria-labelledby="ln-hero-title">
      <div className="ln-scene" role="img" aria-label={c.hero.scene}>
        <picture>
          <source media="(max-width: 767px)" srcSet="/landing/hero-tall-soft.webp" />
          <img className="ln-soft" src="/landing/hero-wide-soft.webp" alt="" width={96} height={55} />
        </picture>
        <picture>
          <source media="(max-width: 767px)" srcSet="/landing/hero-tall.webp" />
          <img className="ln-sharp" src="/landing/hero-wide.webp" alt="" width={1560} height={900} fetchPriority="high" />
        </picture>
        <video ref={video} muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1} />
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      <div className="ln-veil" aria-hidden="true" />
      <div className="ln-ring" aria-hidden="true"><i /><i /><i /><i /></div>
      <div className="ln-hero-in">
        <h1 id="ln-hero-title">{c.hero.title}</h1>
        <p>{c.hero.line}</p>
        <div className="ln-acts">
          <a className="ln-btn ln-btn-pink" href="/user/find-my-photos">{c.hero.find}</a>
          <a className="ln-btn ln-btn-line" href="/user/photographers">{c.hero.book}</a>
        </div>
        <small>{c.hero.findNote}</small>
      </div>
      <button type="button" className="ln-pause" aria-pressed={paused} aria-label={paused ? c.play : c.pause} onClick={() => setPaused(!paused)}>
        <PauseIcon paused={paused} />
      </button>
    </section>
  );
}

export function PauseIcon({ paused }: { paused: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
      {paused ? <path d="M4 2.2v11.6L13.6 8z" /> : <path d="M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z" />}
    </svg>
  );
}
