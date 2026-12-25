'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { pickLive, useLive, watchHref } from '@/lib/live/liveNow';
import { themeNow } from '@/lib/theme/theme';
import Sparks from '../components/Sparks';
import { useLanguage } from '../providers/LanguageProvider';
import { useCopy } from './copy';
import { useCalm } from './hooks';
import type { Kind } from './kinds';
import { cover, createLens, type Lens } from './lens';
import Title from './Title';

interface Spot {
  kind: Kind;
  /** Seconds into the shot when the focus comes to this person. */
  from: number;
  /** The middle of the face, 0 to 1 of the frame, at these seconds into the shot. Marked by hand on the film. */
  at: [number, number, number][];
  /** The same face in the opening still, when the first mark is later in the shot. */
  still?: [number, number];
}
interface Film { w: number; h: number; /** Seconds in each shot. */ len: number; shots: { /** The kind of event in each panel, left to right. */ panels: Kind[]; visit: Spot[] }[] }
/** The hero film is a few shots in a row, each of one or three events side by side. */
const FILMS: Record<'wide' | 'tall', Film> = {
  wide: { w: 1404, h: 810, len: 3.6, shots: [
    { panels: ['choir', 'concert', 'wedding'], visit: [
      { kind: 'concert', from: 0, at: [[0.1, 0.559, 0.234], [0.4, 0.542, 0.214], [0.7, 0.528, 0.256], [1, 0.527, 0.214], [1.3, 0.545, 0.265], [1.6, 0.572, 0.231], [1.9, 0.6, 0.291], [2.2, 0.578, 0.225]] },
      { kind: 'wedding', from: 2.45, at: [[2.5, 0.924, 0.331], [2.8, 0.883, 0.336], [3.1, 0.844, 0.341], [3.4, 0.809, 0.371]], still: [0.82, 0.318] }] },
    { panels: ['sport', 'graduation', 'birthday'], visit: [
      { kind: 'graduation', from: 0, at: [[0.1, 0.506, 0.335], [0.7, 0.505, 0.338], [1.3, 0.507, 0.345], [1.6, 0.516, 0.341]] },
      { kind: 'birthday', from: 1.8, at: [[1.9, 0.85, 0.302], [2.2, 0.855, 0.337], [2.5, 0.873, 0.336], [2.8, 0.891, 0.306], [3.1, 0.896, 0.306], [3.4, 0.873, 0.321]] }] },
    { panels: ['graduation', 'conference', 'wedding'], visit: [
      { kind: 'wedding', from: 0, at: [[0.1, 0.909, 0.38], [0.4, 0.893, 0.334], [0.7, 0.881, 0.332], [1, 0.854, 0.296], [1.3, 0.82, 0.29], [1.6, 0.79, 0.353]] },
      { kind: 'conference', from: 1.75, at: [[1.9, 0.501, 0.155], [2.2, 0.503, 0.155], [2.5, 0.505, 0.155], [2.8, 0.501, 0.153], [3.1, 0.499, 0.151], [3.4, 0.495, 0.151]] }] },
  ] },
  tall: { w: 540, h: 960, len: 2.8, shots: [
    { panels: ['concert'], visit: [{ kind: 'concert', from: 0, at: [[0.1, 0.645, 0.232], [0.4, 0.582, 0.199], [0.7, 0.547, 0.241], [1, 0.604, 0.193], [1.3, 0.626, 0.25], [1.6, 0.682, 0.207], [1.9, 0.732, 0.279], [2.2, 0.71, 0.215], [2.5, 0.652, 0.265]] }] },
    { panels: ['birthday'], visit: [{ kind: 'birthday', from: 0, at: [[0.1, 0.598, 0.334], [0.4, 0.6, 0.326], [0.7, 0.601, 0.31], [1, 0.596, 0.309], [1.3, 0.586, 0.302], [1.6, 0.573, 0.28], [1.9, 0.559, 0.292], [2.2, 0.573, 0.322], [2.5, 0.595, 0.334]] }] },
    { panels: ['wedding'], visit: [
      { kind: 'wedding', from: 0, at: [[0.1, 0.93, 0.36], [0.4, 0.877, 0.346], [0.7, 0.653, 0.353], [1, 0.442, 0.332]] },
      { kind: 'wedding', from: 1.2, at: [[1.3, 0.841, 0.312], [1.6, 0.717, 0.318], [1.9, 0.608, 0.332], [2.2, 0.47, 0.346], [2.5, 0.285, 0.356]] }] },
    { panels: ['graduation'], visit: [{ kind: 'graduation', from: 0, at: [[0.1, 0.513, 0.33], [0.7, 0.519, 0.33], [1.3, 0.514, 0.33], [1.9, 0.527, 0.33], [2.5, 0.569, 0.34]] }] },
    { panels: ['wedding'], visit: [
      { kind: 'wedding', from: 0, at: [[0.1, 0.726, 0.366], [0.4, 0.652, 0.319], [0.7, 0.637, 0.313], [1, 0.562, 0.286], [1.3, 0.459, 0.28], [1.6, 0.373, 0.333], [1.9, 0.244, 0.384]] },
      { kind: 'wedding', from: 2, at: [[2.2, 0.838, 0.319], [2.5, 0.681, 0.344]] }] },
  ] },
};
/** Where the face is at this moment, between the two nearest marks. */
export function along(at: Spot['at'], t: number): [number, number] {
  const n = at.findIndex((m) => m[0] >= t);
  if (n < 0) return [at[at.length - 1][1], at[at.length - 1][2]];
  if (n === 0) return [at[0][1], at[0][2]];
  const [p, q] = [at[n - 1], at[n]], m = (t - p[0]) / (q[0] - p[0]);
  return [p[1] + (q[1] - p[1]) * m, p[2] + (q[2] - p[2]) * m];
}
/** A cover we know nothing about: people usually stand in the middle, a little above it. */
const USUAL: [number, number] = [0.5, 0.36];
const HOLD = 3600;

export default function Hero() {
  const c = useCopy();
  const calm = useCalm();
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(false);
  const [kind, setKind] = useState<Kind>('concert');
  const stop = paused || calm;
  const stopRef = useRef(stop);
  useEffect(() => { stopRef.current = stop; }, [stop]);
  const { locale } = useLanguage();
  const live = useLive();
  const it = live.items[live.pick] ?? live.items[0];
  /** While somebody is live, their event is the picture and the focus frame records it. */
  const onAir = live.phase === 'live' && !live.small && !!it;
  const airRef = useRef(false);
  const faceRef = useRef(USUAL);
  useEffect(() => { airRef.current = onAir; faceRef.current = it?.face ?? USUAL; root.current?.dispatchEvent(new Event('lens-wake')); }, [onAir, it?.id, it?.face]);

  useEffect(() => {
    const el = root.current, cv = canvas.current, vid = video.current;
    if (!el || !cv || !vid) return;
    const shape = window.matchMedia('(max-width: 767px)').matches ? 'tall' : 'wide';
    const film = FILMS[shape];
    let W = 0, H = 0, R = 0, raf = 0, face = 0, lens: Lens | null = null, onScreen = true, dead = false;
    let settled = false, steered = -HOLD, turn = 0, last = 0, lastVideo = -1, locked = false, still = 0;
    /** Whether the film is what the visitor sees now, when its last new frame came, and when a frame was last checked. */
    let showing = false, moved = 0, checked = -1e9, rad = 0;
    const at = { x: 0, y: 0 }, to = { x: 0, y: 0 };
    let open = 1;

    let said: Kind = 'concert';
    const say = (k: Kind) => { if (k !== said) { said = k; setKind(k); } };
    /** The shot on screen now, and how far into it we are. */
    const shotNow = () => {
      const t = vid.currentTime % (film.len * film.shots.length), n = Math.min(film.shots.length - 1, Math.floor(t / film.len));
      return { shot: film.shots[n], into: t - n * film.len };
    };
    const words = el.querySelector<HTMLElement>('.ln-hero-in')!;
    /** Half the side of the focus frame, and how low and how far left it may go before it meets the words. */
    let half = 0, low = 0, edge = 0;
    /** Beside the words the frame stands clear of them. A hand may still take it anywhere. */
    const clear = (p: { x: number; y: number }) => (shape === 'wide' && p.y + half + 40 > words.offsetTop ? { x: Math.max(p.x, edge + half + 14), y: p.y } : p);
    const keep = (p: { x: number; y: number }) => (shape === 'tall' ? { x: p.x, y: Math.min(p.y, low - half - 8) } : p);
    const faceNow = () => {
      if (airRef.current) {
        const [fx, fy] = faceRef.current, pic = el.querySelector<HTMLImageElement>('.ln-air-box .ln-sharp');
        const x = shape === 'tall' ? 0 : W * 0.38, w = W - x, h = shape === 'tall' ? low : H;
        // The same sums as object-fit: cover with object-position: 50% 40%, so the frame lands on the face wherever the crop puts it.
        const nw = pic?.naturalWidth || 16, nh = pic?.naturalHeight || 9, k = Math.max(w / nw, h / nh);
        return keep({ x: Math.min(W - half, Math.max(x + half, x + (w - nw * k) * 0.5 + fx * nw * k)), y: Math.max(60, (h - nh * k) * 0.4 + fy * nh * k) });
      }
      const { shot, into } = shotNow(), box = cover(W, H, film.w, film.h);
      const rolling = showing && !vid.paused;
      // While the film runs each face gets its share of the shot; over the still, the focus goes round by the clock.
      const n = showing ? shot.visit.reduce((m, v, i) => (into >= v.from ? i : m), 0) : face % shot.visit.length;
      const spot = shot.visit[n];
      // The frame follows with a short delay, so it aims where the face will be by then.
      const p = !showing && spot.still ? spot.still : along(spot.at, into + (rolling ? 0.27 : 0));
      say(spot.kind);
      return clear(keep({ x: Math.min(W - 24, Math.max(24, box.x + p[0] * box.w)), y: box.y + p[1] * box.h }));
    };
    /** Which event is under the hand that is steering. */
    const under = () => {
      if (airRef.current) return;
      const { shot } = shotNow(), box = cover(W, H, film.w, film.h);
      say(shot.panels[Math.min(shot.panels.length - 1, Math.max(0, Math.floor(((at.x - box.x) / box.w) * shot.panels.length)))]);
    };
    const ring = el.querySelector<HTMLElement>('.ln-ring')!;
    // Written on the two things that move, not on the section, so the rest of the hero is not styled again on every frame.
    const place = () => {
      ring.style.transform = `translate3d(${(at.x - rad).toFixed(1)}px, ${(at.y - rad).toFixed(1)}px, 0)`;
      ring.style.setProperty('--fr', `${rad.toFixed(1)}px`);
      ring.toggleAttribute('data-over', shape === 'wide' && at.x - half < edge);
      if (el.hasAttribute('data-film')) return;
      el.querySelectorAll<HTMLElement>('.ln-sharp').forEach((sharp) => {
        sharp.style.setProperty('--fx', `${at.x.toFixed(1)}px`);
        sharp.style.setProperty('--fy', `${at.y.toFixed(1)}px`);
        sharp.style.setProperty('--fr', `${rad.toFixed(1)}px`);
      });
    };
    /** Near the top edge the frame is a little smaller, so all four corners stay in view and the face stays in the middle. */
    const fit = () => (performance.now() - steered > HOLD ? Math.max(R * 0.45, Math.min(R, (to.y - (shape === 'tall' || airRef.current ? 44 : 10)) / 0.6)) : R);
    const show = (on: boolean) => {
      if (on === showing) return;
      showing = on;
      el.toggleAttribute('data-film', on);
      // The still under it takes over with its own clear spot where the focus is now.
      if (!on) place();
    };
    const measure = () => {
      const fresh = W === 0;
      W = el.clientWidth; H = el.clientHeight;
      R = shape === 'tall' ? Math.min(W * 0.34, H * 0.22) : Math.min(W * (W < 1024 ? 0.2 : 0.34), H * 0.3);
      half = R * 0.6; low = H - words.offsetHeight;
      edge = Math.max(0, ...[...words.querySelectorAll('h1, p, .ln-acts, .ln-onair')].map((n) => n.getBoundingClientRect().right - el.getBoundingClientRect().left)) || 0;
      el.style.setProperty('--low', `${words.offsetHeight}px`);
      el.style.setProperty('--fr', `${R.toFixed(0)}px`);
      if (fresh || performance.now() - steered > HOLD) Object.assign(to, faceNow());
      if (fresh) { Object.assign(at, to); rad = fit(); place(); }
      lens?.size(W, H);
      checked = -1e9;
    };

    const tick = (now: number) => {
      raf = 0;
      if (dead || !onScreen) return;
      // Thirty frames a second is as smooth as the film itself and leaves a phone half its time for everything else.
      if (shape === 'tall' && last && now - last < 30) { go(); return; }
      const dt = Math.min(50, now - (last || now)); last = now;
      const free = now - steered > HOLD, air = airRef.current;
      if (air) show(false);
      if (free && !stopRef.current && now > turn) {
        face += 1; turn = now + HOLD;
      }
      if (free && (air || !stopRef.current)) Object.assign(to, faceNow()); else if (!free) under();
      const k = 1 - Math.exp(-dt / (free ? 260 : 70));
      const dx = to.x - at.x, dy = to.y - at.y, far = Math.hypot(dx, dy);
      at.x += dx * k; at.y += dy * k;
      const grow = fit() - rad;
      rad += grow * k;
      // The lens hunts while it travels and bites when it arrives.
      // At a cut everything goes soft for a moment and the next event comes up sharp, the way a camera changes its mind.
      const into = showing ? shotNow().into : 1, cut = into < 0.1 || into > film.len - 0.22;
      const want = cut ? 0 : far > R * 0.7 ? 0.62 : 1;
      open += (want - open) * (1 - Math.exp(-dt / (cut ? 55 : 150)));
      still = far < R * 0.3 ? still + dt : 0;
      if (still > 140 !== locked) { locked = !locked; el.toggleAttribute('data-locked', locked); }
      if (far > 0.1 || Math.abs(grow) > 0.2) place();
      if (lens && !air) {
        const again = vid.currentTime < lastVideo;
        const fresh = vid.currentTime !== lastVideo && vid.currentTime > 0 && vid.readyState >= 2;
        if (fresh || (showing && (far > 0.1 || Math.abs(want - open) > 0.003 || Math.abs(grow) > 0.2))) {
          const drawn = lens.draw(vid, fresh, { x: at.x, y: at.y, r: rad * (0.8 + 0.2 * open), open });
          if (fresh) {
            lastVideo = vid.currentTime; moved = now;
            // A frame counts once it has been drawn and seen to be a picture. Looked at again every second, and when the film starts over.
            if (again || now - checked > (showing ? 1000 : 250)) {
              const good = drawn && lens.real();
              checked = now;
              show(good);
            }
          }
        }
        // The film has stopped by itself, on a slow line for one: the still is better than a frozen or empty picture.
        if (vid.paused) moved = now;
        if (showing && now - moved > 1500) show(false);
      }
      // Without the film there is nothing to draw between two moves.
      if ((lens && !vid.paused && !air) || far > 0.1 || still <= 140 || Math.abs(want - open) > 0.003 || Math.abs(grow) > 0.2) go();
      else if (!stopRef.current) window.setTimeout(go, Math.max(60, turn - now));
    };
    const go = () => { if (!raf && !dead && onScreen) raf = requestAnimationFrame(tick); };

    const steer = (e: PointerEvent) => {
      const b = el.getBoundingClientRect();
      Object.assign(to, keep({ x: e.clientX - b.left, y: e.clientY - b.top }));
      steered = performance.now(); turn = steered + HOLD;
      go();
    };
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting; last = 0; moved = performance.now();
      if (onScreen && lens && !stopRef.current) void vid.play().catch(() => {});
      if (!onScreen) vid.pause();
      go();
    });
    const ro = new ResizeObserver(() => { measure(); go(); });
    measure();
    turn = performance.now() + HOLD;
    io.observe(el); ro.observe(el); ro.observe(words);
    el.addEventListener('pointermove', steer, { passive: true });
    el.addEventListener('pointerdown', steer, { passive: true });
    const wake = () => { if (settled) start(); go(); };
    el.addEventListener('lens-wake', wake);
    const turned = () => { lens?.tone(themeNow() === 'dark'); if (showing) lens?.draw(vid, false, { x: at.x, y: at.y, r: rad * (0.8 + 0.2 * open), open }); go(); };
    window.addEventListener('ck-theme', turned);

    // The words and buttons are already working. The film starts at the first touch, or once the page has settled.
    const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    let begun = false;
    /** No film after all: the stills carry the hero, with the same focus moving over them. */
    const failed = () => { show(false); lens = null; vid.pause(); go(); };
    /** Back from another tab: the first frame is looked at again before it is trusted. */
    const back = () => {
      if (document.hidden) return;
      checked = -1e9; moved = performance.now(); last = 0;
      if (lens && onScreen && !stopRef.current) void vid.play().catch(() => {});
      go();
    };
    document.addEventListener('visibilitychange', back);
    const start = () => {
      if (dead || saver || begun || stopRef.current) return; // somebody who wants stillness keeps the stills and the CSS lens
      begun = true;
      lens = createLens(cv);
      if (!lens) return;
      cv.addEventListener('webglcontextlost', failed);
      vid.addEventListener('error', failed);
      lens.tone(themeNow() === 'dark');
      lens.size(W, H);
      vid.src = `/landing/hero-${shape}.mp4`;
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
      document.removeEventListener('visibilitychange', back);
      cv.removeEventListener('webglcontextlost', failed);
      vid.removeEventListener('error', failed);
      first.forEach((n) => window.removeEventListener(n, start));
      el.removeEventListener('pointermove', steer);
      el.removeEventListener('pointerdown', steer);
      el.removeEventListener('lens-wake', wake);
      window.removeEventListener('ck-theme', turned);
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
    <section ref={root} className="ln-hero" data-air={onAir || undefined} aria-labelledby="ln-hero-title">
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
      {onAir && it.cover && (
        <div className="ln-air" key={it.id} aria-hidden="true">
          <Image className="ln-far" src={it.cover} alt="" fill sizes="50vw" />
          <div className="ln-air-box">
            <Image className="ln-soft" src={it.cover} alt="" fill sizes="(max-width: 767px) 100vw, 62vw" />
            <Image className="ln-sharp" src={it.cover} alt="" fill sizes="(max-width: 767px) 100vw, 62vw" onLoad={() => root.current?.dispatchEvent(new Event('lens-wake'))} />
          </div>
        </div>
      )}
      <div className="ln-veil" aria-hidden="true" />
      <div className="ln-ring" aria-hidden="true"><i /><i /><i /><i /><span key={onAir ? 'air' : kind}>{onAir ? c.now.live : c.events[kind]}</span></div>
      <div className="ln-hero-in">
        <Title as="h1" id="ln-hero-title" text={c.hero.title} />
        <p>{c.hero.line}</p>
        <div className="ln-acts">
          <a className="ln-btn ln-btn-pink" href="/user/find-my-photos">{c.hero.find}</a>
          <a className="ln-btn ln-btn-2 ln-btn-line" href="/user/photographers">{c.hero.book}</a>
        </div>
        <small>{c.hero.findNote}</small>
        {it && live.phase !== 'none' && !(live.phase === 'live' && live.small) && (
          <div className="ln-onair" data-phase={live.phase}>
            {live.phase === 'live' && <Sparks n={9} />}
            <p className="ln-ink">{live.phase === 'live' ? c.now.on : live.phase === 'soon' ? c.now.soonOn : c.now.endOn}</p>
            <strong>{it.title}</strong>
            {live.phase === 'live' && live.viewers[it.id] ? <span>{c.now.watching(live.viewers[it.id])}</span> : null}
            {live.phase === 'soon' && it.startsAt ? <span>{c.now.at(new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(it.startsAt))}</span> : null}
            {live.phase === 'ended' ? <span>{c.now.ended}</span> : null}
            <div>
              <a className={`ln-btn ${live.phase === 'live' ? 'ln-btn-red' : 'ln-btn-2 ln-btn-line'}`} href={watchHref(it.id)}>{live.phase === 'live' ? c.now.watch : c.now.ready}{live.phase === 'live' && <Sparks n={5} />}</a>
              {live.items.length > 1 && <button type="button" className="ln-flick" aria-label={c.now.another} onClick={() => pickLive(live.pick + 1)}>{live.items.map((x, i) => <i key={x.id} data-on={i === live.pick || undefined} />)}<b aria-hidden="true">›</b></button>}
            </div>
          </div>
        )}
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
