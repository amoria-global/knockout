'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { pickLive, useLive, watchHref } from '@/lib/live/liveNow';
import { useLanguage } from '../providers/LanguageProvider';
import { useCopy } from './copy';
import { useCalm } from './hooks';
import type { Kind } from './kinds';
import { cover, createLens, type Lens } from './lens';
import Title from './Title';

interface Spot { kind: Kind; /** Where the face is, 0 to 1 of the frame, at even steps through the shot. */ at: [number, number][] }
interface Film { w: number; h: number; /** Seconds in each shot. */ len: number; shots: { /** The kind of event in each panel, left to right. */ panels: Kind[]; visit: Spot[] }[] }
/** The hero film is a few shots in a row, each of one or three events side by side. The focus visits the faces marked here by hand. */
const FILMS: Record<'wide' | 'tall', Film> = {
  wide: { w: 1404, h: 810, len: 3.6, shots: [
    { panels: ['choir', 'concert', 'wedding'], visit: [{ kind: 'concert', at: [[0.534, 0.22], [0.567, 0.235], [0.54, 0.25]] }, { kind: 'wedding', at: [[0.905, 0.33], [0.887, 0.32], [0.862, 0.32]] }] },
    { panels: ['sport', 'graduation', 'birthday'], visit: [{ kind: 'graduation', at: [[0.503, 0.32], [0.527, 0.32], [0.524, 0.32]] }, { kind: 'birthday', at: [[0.863, 0.3], [0.855, 0.285], [0.89, 0.3]] }] },
    { panels: ['graduation', 'conference', 'wedding'], visit: [{ kind: 'conference', at: [[0.52, 0.17], [0.5, 0.17], [0.49, 0.17]] }, { kind: 'wedding', at: [[0.886, 0.33], [0.79, 0.32], [0.88, 0.37]] }] },
  ] },
  tall: { w: 540, h: 960, len: 2.8, shots: [
    { panels: ['concert'], visit: [{ kind: 'concert', at: [[0.57, 0.21], [0.76, 0.25]] }] },
    { panels: ['birthday'], visit: [{ kind: 'birthday', at: [[0.59, 0.31], [0.555, 0.31]] }] },
    { panels: ['wedding'], visit: [{ kind: 'wedding', at: [[0.7, 0.34], [0.59, 0.33]] }] },
    { panels: ['graduation'], visit: [{ kind: 'graduation', at: [[0.52, 0.35], [0.555, 0.34]] }] },
    { panels: ['wedding'], visit: [{ kind: 'wedding', at: [[0.65, 0.33], [0.24, 0.35]] }] },
  ] },
};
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
  useEffect(() => { airRef.current = onAir; root.current?.dispatchEvent(new Event('lens-wake')); }, [onAir, it?.id]);

  useEffect(() => {
    const el = root.current, cv = canvas.current, vid = video.current;
    if (!el || !cv || !vid) return;
    const shape = window.matchMedia('(max-width: 767px)').matches ? 'tall' : 'wide';
    const film = FILMS[shape];
    let W = 0, H = 0, R = 0, raf = 0, face = 0, lens: Lens | null = null, onScreen = true, dead = false;
    let settled = false, steered = -HOLD, turn = 0, last = 0, lastVideo = -1, locked = false, still = 0;
    const at = { x: 0, y: 0 }, to = { x: 0, y: 0 };
    let open = 1;

    let said: Kind = 'concert';
    const say = (k: Kind) => { if (k !== said) { said = k; setKind(k); } };
    /** The shot on screen now, and how far into it we are. */
    const shotNow = () => {
      const t = vid.currentTime % (film.len * film.shots.length), n = Math.min(film.shots.length - 1, Math.floor(t / film.len));
      return { shot: film.shots[n], into: t - n * film.len };
    };
    const faceNow = () => {
      if (airRef.current) return W < 768 ? { x: W * 0.5, y: H * 0.25 } : { x: W * 0.69, y: H * 0.42 };
      const { shot, into } = shotNow(), box = cover(W, H, film.w, film.h);
      // While the film runs each face gets its share of the shot; over the still, the focus goes round by the clock.
      const n = lens ? Math.min(shot.visit.length - 1, Math.floor((into / film.len) * shot.visit.length)) : face % shot.visit.length;
      const spot = shot.visit[n], along = (into / film.len) * spot.at.length, k = Math.min(spot.at.length - 1, Math.floor(along));
      const p = spot.at[k], q = spot.at[Math.min(spot.at.length - 1, k + 1)], m = Math.min(1, along - k);
      say(spot.kind);
      return { x: Math.min(W - 24, Math.max(24, box.x + (p[0] + (q[0] - p[0]) * m) * box.w)), y: box.y + (p[1] + (q[1] - p[1]) * m) * box.h };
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
      ring.style.transform = `translate3d(${(at.x - R).toFixed(1)}px, ${(at.y - R).toFixed(1)}px, 0)`;
      if (el.hasAttribute('data-film')) return;
      el.querySelectorAll<HTMLElement>('.ln-sharp').forEach((sharp) => {
        sharp.style.setProperty('--fx', `${at.x.toFixed(1)}px`);
        sharp.style.setProperty('--fy', `${at.y.toFixed(1)}px`);
      });
    };
    const measure = () => {
      const fresh = W === 0;
      W = el.clientWidth; H = el.clientHeight; R = Math.min(W * 0.34, H * 0.3);
      el.style.setProperty('--fr', `${R.toFixed(0)}px`);
      if (fresh || performance.now() - steered > HOLD) Object.assign(to, faceNow());
      if (fresh) { Object.assign(at, to); place(); }
      lens?.size(W, H);
      lastVideo = -1;
    };

    const tick = (now: number) => {
      raf = 0;
      if (dead || !onScreen) return;
      // Thirty frames a second is as smooth as the film itself and leaves a phone half its time for everything else.
      if (shape === 'tall' && last && now - last < 30) { go(); return; }
      const dt = Math.min(50, now - (last || now)); last = now;
      const free = now - steered > HOLD, air = airRef.current;
      if (air && el.hasAttribute('data-film')) { el.removeAttribute('data-film'); place(); }
      if (free && !stopRef.current && now > turn) {
        face += 1; turn = now + HOLD;
      }
      if (free && (air || !stopRef.current)) Object.assign(to, faceNow()); else if (!free) under();
      const k = 1 - Math.exp(-dt / (free ? 260 : 70));
      const dx = to.x - at.x, dy = to.y - at.y, far = Math.hypot(dx, dy);
      at.x += dx * k; at.y += dy * k;
      // The lens hunts while it travels and bites when it arrives.
      // At a cut everything goes soft for a moment and the next event comes up sharp, the way a camera changes its mind.
      const into = lens && !air ? shotNow().into : 1, cut = into < 0.1 || into > film.len - 0.22;
      const want = cut ? 0 : far > R * 0.7 ? 0.62 : 1;
      open += (want - open) * (1 - Math.exp(-dt / (cut ? 55 : 150)));
      still = far < R * 0.3 ? still + dt : 0;
      if (still > 140 !== locked) { locked = !locked; el.toggleAttribute('data-locked', locked); }
      if (far > 0.1) place();
      if (lens && !air) {
        const fresh = vid.currentTime !== lastVideo && vid.currentTime > 0 && vid.readyState >= 2;
        if (fresh || far > 0.1 || Math.abs(want - open) > 0.003) lens.draw(vid, fresh, { x: at.x, y: at.y, r: R * (0.8 + 0.2 * open), open });
        if (fresh) {
          lastVideo = vid.currentTime;
          if (!el.hasAttribute('data-film')) el.setAttribute('data-film', '');
        }
      }
      // Without the film there is nothing to draw between two moves.
      if ((lens && !vid.paused && !air) || far > 0.1 || still <= 140 || Math.abs(want - open) > 0.003) go();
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
          {/* People stand in the middle of their event pictures, so the picture is centred on the frame. */}
          <div className="ln-air-box">
            <Image className="ln-soft" src={it.cover} alt="" fill sizes="(max-width: 767px) 100vw, 62vw" />
            <Image className="ln-sharp" src={it.cover} alt="" fill sizes="(max-width: 767px) 100vw, 62vw" />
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
          <a className="ln-btn ln-btn-line" href="/user/photographers">{c.hero.book}</a>
        </div>
        <small>{c.hero.findNote}</small>
      </div>
      {it && live.phase !== 'none' && !(live.phase === 'live' && live.small) && (
        <div className="ln-onair" data-phase={live.phase}>
          <p className={live.phase === 'live' ? 'ln-ink ln-ink-grad' : 'ln-ink'}>{live.phase === 'live' ? c.now.on : live.phase === 'soon' ? c.now.soonOn : c.now.endOn}</p>
          <strong>{it.title}</strong>
          {live.phase === 'live' && live.viewers[it.id] ? <span>{c.now.watching(live.viewers[it.id])}</span> : null}
          {live.phase === 'soon' && it.startsAt ? <span>{c.now.at(new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(it.startsAt))}</span> : null}
          {live.phase === 'ended' ? <span>{c.now.ended}</span> : null}
          <div>
            <a className={`ln-btn ${live.phase === 'live' ? 'ln-btn-grad' : 'ln-btn-line'}`} href={watchHref(it.id)}>{live.phase === 'live' ? c.now.watch : c.now.ready}</a>
            {live.items.length > 1 && <button type="button" className="ln-flick" aria-label={c.now.another} onClick={() => pickLive(live.pick + 1)}>{live.items.map((x, i) => <i key={x.id} data-on={i === live.pick || undefined} />)}<b aria-hidden="true">›</b></button>}
          </div>
        </div>
      )}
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
