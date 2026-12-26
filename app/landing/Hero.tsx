'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { pickLive, useLive, watchHref } from '@/lib/live/liveNow';
import { themeNow } from '@/lib/theme/theme';
import Sparks from '../components/Sparks';
import { useLanguage } from '../providers/LanguageProvider';
import { useCopy } from './copy';
import FaceScan from './FaceScan';
import { useCalm } from './hooks';
import type { Kind } from './kinds';
import { cover, createLens, type Lens } from './lens';
import { createFlatLens } from './lensFlat';
import Title from './Title';

interface Spot {
  kind: Kind;
  /** Seconds into the shot when the focus comes to this person. */
  from: number;
  /** The middle of the face, 0 to 1 of the frame, at these seconds into the shot. Followed through the film from one checked position. */
  at: [number, number, number][];
  /** The same face in the opening still, when the first mark is later in the shot. */
  still?: [number, number];
}
interface Film { w: number; h: number; /** Seconds in each shot. */ len: number; shots: { /** The kind of event in each panel, left to right. */ panels: Kind[]; visit: Spot[] }[] }
/** The hero film is a few shots in a row, each of one or three events side by side. */
const FILMS: Record<'wide' | 'tall', Film> = {
  wide: { w: 1404, h: 810, len: 3.6, shots: [
    { panels: ['choir', 'concert', 'wedding'], visit: [
      { kind: 'concert', from: 0, at: [[0.04, 0.538, 0.238], [0.25, 0.529, 0.221], [0.46, 0.524, 0.198], [0.67, 0.519, 0.24], [0.88, 0.521, 0.236], [1.08, 0.533, 0.221], [1.29, 0.547, 0.276], [1.5, 0.554, 0.232], [1.71, 0.568, 0.252], [1.92, 0.577, 0.286], [2.13, 0.573, 0.242], [2.33, 0.553, 0.278], [2.54, 0.536, 0.273], [2.75, 0.523, 0.249], [2.96, 0.51, 0.279], [3.17, 0.5, 0.247], [3.38, 0.486, 0.266], [3.54, 0.476, 0.285]] },
      { kind: 'wedding', from: 2.45, at: [[1.08, 0.993, 0.289], [1.29, 0.993, 0.294], [1.5, 0.987, 0.305], [1.71, 0.979, 0.309], [1.92, 0.973, 0.318], [2.13, 0.964, 0.316], [2.33, 0.947, 0.315], [2.54, 0.922, 0.328], [2.75, 0.891, 0.34], [2.96, 0.863, 0.339], [3.17, 0.838, 0.35], [3.38, 0.815, 0.366], [3.54, 0.801, 0.37]], still: [0.82, 0.318] }] },
    { panels: ['sport', 'graduation', 'birthday'], visit: [
      { kind: 'graduation', from: 0, at: [[0.07, 0.5, 0.322], [0.27, 0.505, 0.322], [0.48, 0.511, 0.332], [0.69, 0.512, 0.336], [0.9, 0.514, 0.327], [1.11, 0.518, 0.329], [1.32, 0.518, 0.336], [1.52, 0.521, 0.328], [1.73, 0.526, 0.327], [1.94, 0.525, 0.328], [2.15, 0.525, 0.327], [2.36, 0.524, 0.327], [2.57, 0.515, 0.317], [2.77, 0.516, 0.306], [2.98, 0.525, 0.326], [3.19, 0.527, 0.333], [3.4, 0.533, 0.322], [3.52, 0.535, 0.322]] },
      { kind: 'birthday', from: 1.8, at: [[0.07, 0.846, 0.449], [0.27, 0.85, 0.449], [0.48, 0.846, 0.453], [0.69, 0.838, 0.461], [0.9, 0.836, 0.445], [1.11, 0.839, 0.434], [1.32, 0.846, 0.441], [1.52, 0.853, 0.446], [1.73, 0.858, 0.443], [1.94, 0.855, 0.428], [2.15, 0.853, 0.402], [2.36, 0.851, 0.427], [2.57, 0.852, 0.473], [2.77, 0.84, 0.487], [2.98, 0.828, 0.487], [3.19, 0.827, 0.472], [3.4, 0.84, 0.452], [3.52, 0.843, 0.454]] }] },
    { panels: ['graduation', 'conference', 'wedding'], visit: [
      { kind: 'wedding', from: 0, at: [[0.05, 0.911, 0.383], [0.26, 0.901, 0.357], [0.47, 0.892, 0.331], [0.67, 0.882, 0.329], [0.88, 0.868, 0.306], [1.09, 0.845, 0.292], [1.3, 0.825, 0.294], [1.42, 0.817, 0.303], [1.6, 0.790, 0.344], [1.8, 0.762, 0.353]] },
      { kind: 'conference', from: 1.75, at: [[0.05, 0.559, 0.162], [0.26, 0.555, 0.161], [0.47, 0.548, 0.157], [0.67, 0.54, 0.156], [0.88, 0.533, 0.156], [1.09, 0.526, 0.156], [1.3, 0.519, 0.156], [1.51, 0.512, 0.156], [1.72, 0.51, 0.156], [1.92, 0.51, 0.156], [2.13, 0.508, 0.156], [2.34, 0.508, 0.156], [2.55, 0.508, 0.159], [2.76, 0.506, 0.159], [2.97, 0.503, 0.159], [3.17, 0.503, 0.16], [3.38, 0.503, 0.171], [3.51, 0.503, 0.175]] }] },
  ] },
  tall: { w: 540, h: 960, len: 2.8, shots: [
    { panels: ['concert'], visit: [{ kind: 'concert', from: 0, at: [[0.04, 0.635, 0.231], [0.25, 0.617, 0.217], [0.46, 0.59, 0.196], [0.67, 0.567, 0.232], [0.88, 0.567, 0.22], [1.08, 0.601, 0.202], [1.29, 0.628, 0.251], [1.5, 0.673, 0.218], [1.71, 0.724, 0.245], [1.92, 0.755, 0.279], [2.13, 0.752, 0.246], [2.33, 0.697, 0.285], [2.54, 0.647, 0.284], [2.75, 0.618, 0.265]] }] },
    { panels: ['birthday'], visit: [{ kind: 'birthday', from: 0, at: [[0.08, 0.582, 0.425], [0.28, 0.595, 0.425], [0.49, 0.582, 0.429], [0.7, 0.559, 0.436], [0.91, 0.549, 0.421], [1.12, 0.554, 0.413], [1.33, 0.574, 0.417], [1.53, 0.595, 0.42], [1.74, 0.609, 0.418], [1.95, 0.604, 0.405], [2.16, 0.597, 0.38], [2.37, 0.588, 0.403], [2.58, 0.592, 0.447], [2.74, 0.577, 0.459]] }] },
    { panels: ['wedding'], visit: [
      { kind: 'wedding', from: 0, at: [[0.07, 0.965, 0.372], [0.28, 0.901, 0.367], [0.48, 0.776, 0.354], [0.69, 0.627, 0.354], [0.9, 0.461, 0.347], [1.11, 0.331, 0.337], [1.32, 0.23, 0.343], [1.53, 0.14, 0.347], [1.73, 0.062, 0.337], [1.86, 0.03, 0.337]] },
      { kind: 'wedding', from: 1.2, at: [[0.57, 0.973, 0.341], [0.78, 0.959, 0.329], [0.98, 0.935, 0.325], [1.19, 0.871, 0.32], [1.4, 0.783, 0.317], [1.61, 0.716, 0.326], [1.82, 0.652, 0.328], [2.03, 0.581, 0.325], [2.23, 0.484, 0.336], [2.44, 0.342, 0.352], [2.65, 0.193, 0.349], [2.73, 0.171, 0.349]] }] },
    { panels: ['graduation'], visit: [{ kind: 'graduation', from: 0, at: [[0.06, 0.492, 0.303], [0.27, 0.507, 0.303], [0.48, 0.515, 0.313], [0.68, 0.52, 0.317], [0.89, 0.537, 0.308], [1.1, 0.545, 0.31], [1.31, 0.545, 0.319], [1.52, 0.558, 0.309], [1.73, 0.57, 0.308], [1.93, 0.568, 0.313], [2.14, 0.568, 0.312], [2.35, 0.565, 0.315], [2.56, 0.547, 0.312], [2.73, 0.548, 0.306]] }] },
    { panels: ['wedding'], visit: [
      { kind: 'wedding', from: 0, at: [[0.05, 0.717, 0.383], [0.26, 0.689, 0.357], [0.47, 0.658, 0.329], [0.68, 0.631, 0.327], [0.88, 0.586, 0.305], [1.09, 0.522, 0.291], [1.3, 0.453, 0.295], [1.43, 0.43, 0.304], [1.6, 0.367, 0.345], [1.9, 0.266, 0.389], [2, 0.240, 0.389]] },
      { kind: 'wedding', from: 2, at: [[0.05, 0.886, 0.32], [0.26, 0.887, 0.301], [0.47, 0.902, 0.285], [0.68, 0.928, 0.274], [0.88, 0.959, 0.265], [1.09, 0.973, 0.257], [1.3, 0.973, 0.254], [1.51, 0.973, 0.262], [1.72, 0.95, 0.275], [1.93, 0.926, 0.296], [2.13, 0.897, 0.299], [2.34, 0.829, 0.299], [2.55, 0.692, 0.319], [2.72, 0.607, 0.332]] }] },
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
    let goal = '', was = '', showing = false, moved = 0, checked = -1e9, rad = 0;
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
    const clear = (p: { x: number; y: number }) => (shape === 'wide' && p.y + half + 40 > words.offsetTop ? { x: Math.max(p.x, edge + Math.min(half, Math.max(0, p.y - 10)) + 14), y: p.y } : p);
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
      // The frame follows with a short delay, so it aims where the face will be by then.
      const point = (v: Spot) => (!showing && v.still ? v.still : along(v.at, into + (rolling ? 0.27 : 0)));
      const inView = (v: Spot) => { const x = box.x + point(v)[0] * box.w; return x > half * 0.6 && x < W - half * 0.6; };
      let n = showing ? shot.visit.reduce((m, v, i) => (into >= v.from ? i : m), 0) : face % shot.visit.length;
      // A narrow window cuts off the outer events. Somebody who can be seen is chosen instead.
      if (!inView(shot.visit[n])) { const other = shot.visit.findIndex(inView); if (other >= 0) n = other; }
      const spot = shot.visit[n], p = point(spot);
      goal = `${film.shots.indexOf(shot)}${shape === 'tall' ? `-${n}` : ''}`;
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
      if ((shape === 'tall' || lens?.slow) && last && now - last < 30) { go(); return; }
      const dt = Math.min(50, now - (last || now)); last = now;
      const free = now - steered > HOLD, air = airRef.current;
      if (air) show(false);
      if (free && !stopRef.current && now > turn) {
        face += 1; turn = now + HOLD;
      }
      if (free && (air || !stopRef.current)) Object.assign(to, faceNow()); else if (!free) under();
      // At a cut the picture goes soft and the frame is already on the next face when it comes up sharp.
      if (goal !== was) { was = goal; if (free && showing && !air) { Object.assign(at, to); rad = fit(); open = 0; place(); } }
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
    /** The graphics chip started over: the stills stand in, and the film comes back when the chip does. */
    const lost = (e: Event) => { e.preventDefault(); failed(); };
    const again = () => { begun = false; start(); };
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
      lens = createLens(cv) ?? createFlatLens(cv);
      if (!lens) return;
      cv.addEventListener('webglcontextlost', lost);
      cv.addEventListener('webglcontextrestored', again);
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
      cv.removeEventListener('webglcontextlost', lost);
      cv.removeEventListener('webglcontextrestored', again);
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
          <a className="ln-btn ln-btn-pink" href="/user/photographers">{c.hero.book}</a>
          <a className="ln-btn ln-btn-2 ln-btn-line" href="/user/find-my-photos">{c.hero.find}</a>
        </div>
        <small>{c.hero.findNote} <a href="#creators">{c.hero.tools}</a></small>
        <FaceScan paused={paused} />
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
