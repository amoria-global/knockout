'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { pickLive, useLive, watchHref } from '@/lib/live/liveNow';
import Sparks from '../components/Sparks';
import { useLanguage } from '../providers/LanguageProvider';
import { useCopy } from './copy';
import FaceScan from './FaceScan';
import { useCalm } from './hooks';
import { cover } from './cover';
import Title from './Title';

export type Scene = 'capture' | 'create' | 'experience' | 'discover' | 'sell' | 'relive' | 'explore';
interface Shot { scene: Scene; /** The clip draws a focus frame of its own, so ours steps back and only the name stays. */ own?: true; /** Its name stands at the top, because the clip shows something at the bottom. */ top?: true; /** Which part of the clip stays in view, across and down, 0 to 1: the people clear of the headline. */ pos: [number, number]; /** A little closer, to leave out a label at the edge of the clip. */ zoom?: number; visit: { /** Seconds into the shot. */ from: number; /** The middle of the face, 0 to 1 of the frame. */ at: [number, number] }[] }
/** Where a scene leads when its name is pressed. */
const LEADS: Record<Scene, string> = { capture: '/user/photographers', create: '#creators', experience: '/user/events', discover: '/user/find-my-photos', sell: '/user/auth/signup?userType=Photographer', relive: '/user/browse-photos', explore: '/explore' };
/** Seconds in each shot. */
const LEN = 3;
/** The hero film: seven scenes in a row, each named in the focus frame. A camera that hardly moves, so one mark for a face is enough. */
const FILMS: Record<'wide' | 'tall', { w: number; h: number; shots: Shot[] }> = {
  wide: { w: 1920, h: 1080, shots: [
    { scene: 'capture', pos: [0.25, 0], visit: [{ from: 0, at: [0.41, 0.32] }, { from: 1.5, at: [0.58, 0.27] }] },
    { scene: 'create', pos: [0.7, 0], visit: [{ from: 0, at: [0.76, 0.47] }] },
    { scene: 'experience', pos: [1, 0], zoom: 1.14, visit: [{ from: 0, at: [0.57, 0.51] }] },
    { scene: 'discover', pos: [0.1, 0], own: true, visit: [{ from: 0, at: [0.53, 0.4] }] },
    { scene: 'sell', top: true, pos: [1, 0.5], visit: [{ from: 0, at: [0.68, 0.54] }] },
    { scene: 'relive', pos: [0.6, 0], visit: [{ from: 0, at: [0.54, 0.34] }, { from: 1.5, at: [0.77, 0.47] }] },
    { scene: 'explore', pos: [0.2, 0], visit: [{ from: 0, at: [0.55, 0.5] }, { from: 1.5, at: [0.2, 0.5] }] },
  ] },
  tall: { w: 1080, h: 916, shots: [
    { scene: 'capture', pos: [0.5, 0], visit: [{ from: 0, at: [0.4, 0.31] }, { from: 1.5, at: [0.6, 0.24] }] },
    { scene: 'create', pos: [0.6, 0], visit: [{ from: 0, at: [0.67, 0.45] }] },
    { scene: 'experience', pos: [0.5, 0], visit: [{ from: 0, at: [0.56, 0.49] }] },
    { scene: 'discover', pos: [0.5, 0], own: true, visit: [{ from: 0, at: [0.54, 0.4] }] },
    { scene: 'sell', top: true, pos: [0.8, 1], visit: [{ from: 0, at: [0.72, 0.55] }] },
    { scene: 'relive', pos: [0.6, 0], visit: [{ from: 0, at: [0.6, 0.34] }, { from: 1.5, at: [0.83, 0.42] }] },
    { scene: 'explore', pos: [0.5, 0], visit: [{ from: 0, at: [0.78, 0.45] }, { from: 1.5, at: [0.24, 0.45] }] },
  ] },
};
/** A cover we know nothing about: people usually stand in the middle, a little above it. */
const USUAL: [number, number] = [0.5, 0.36];
const HOLD = 3600;

export default function Hero() {
  const c = useCopy();
  const calm = useCalm();
  const root = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(false);
  const [shot, setShot] = useState<Shot>(FILMS.wide.shots[0]);
  /** The name of a scene leads somewhere, so the film waits while a hand or the keyboard is on it. */
  const [held, setHeld] = useState(false);
  const stop = paused || calm || held;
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
    const el = root.current, vid = video.current;
    if (!el || !vid) return;
    const shape = window.matchMedia('(max-width: 767px)').matches ? 'tall' : 'wide';
    const film = FILMS[shape], scene = el.querySelector<HTMLElement>('.ln-scene')!, room = { w: 0, h: 0, x: 0 };
    let W = 0, H = 0, R = 0, raf = 0, face = 0, onScreen = true, dead = false;
    let settled = false, steered = -HOLD, turn = 0, last = 0, locked = false, still = 0, rad = 0, goal = '', was = '';
    /** Whether the film is what the visitor sees now. */
    let showing = false, begun = false, clock = 0;
    const at = { x: 0, y: 0 }, to = { x: 0, y: 0 };

    let said: Scene = 'capture';
    /** The new framing goes on in the same moment as the new scene, not a render later. */
    const frame = (x: Shot) => { scene.style.setProperty('--pos', `${posOf(x)[0] * 100}% ${posOf(x)[1] * 100}%`); scene.style.setProperty('--zoom', `${x.zoom ?? 1}`); };
    /** In a window taller than wide only a part of the clip fits: the face goes to the middle of it. */
    const posOf = (x: Shot): [number, number] => {
      if (shape === 'tall' || room.w > room.h * 1.1) return x.pos;
      const w = cover(room.w, room.h, film.w, film.h).w;
      return [Math.min(1, Math.max(0, (x.visit[0].at[0] * w - room.w / 2) / (w - room.w || 1))), x.pos[1]];
    };
    const say = (x: Shot) => { if (x.scene !== said) { said = x.scene; frame(x); setShot(x); } };
    /** The shot on screen now, and how far into it we are. */
    const shotNow = () => {
      // During a jump the clock is already there while the picture is not: the name waits for the picture.
      if (showing && !vid.seeking) clock = vid.currentTime;
      const t = showing ? clock : 0, n = Math.min(film.shots.length - 1, Math.floor(t / LEN));
      return { shot: film.shots[n], into: t - n * LEN };
    };
    const words = el.querySelector<HTMLElement>('.ln-hero-in')!;
    /** Half the side of the focus frame, and how low and how far left it may go before it meets the words. */
    let half = 0, low = 0, edge = 0;
    /** Beside the words the frame stands clear of them. A hand may still take it anywhere. */
    const clear = (p: { x: number; y: number }) => (shape === 'wide' && p.y + half + 40 > words.offsetTop ? { x: Math.max(p.x, edge + Math.min(half, Math.max(0, p.y - 10)) + 14), y: p.y } : p);
    const keep = (p: { x: number; y: number }) => (shape === 'tall' ? { x: p.x, y: Math.min(p.y, low - half - (airRef.current ? 8 : 74)) } : p);
    const faceNow = () => {
      if (airRef.current) {
        const [fx, fy] = faceRef.current, pic = el.querySelector<HTMLImageElement>('.ln-air-box .ln-sharp');
        const x = shape === 'tall' ? 0 : W * 0.38, w = W - x, h = shape === 'tall' ? low : H;
        // The same sums as object-fit: cover with object-position: 50% 40%, so the frame lands on the face wherever the crop puts it.
        const nw = pic?.naturalWidth || 16, nh = pic?.naturalHeight || 9, k = Math.max(w / nw, h / nh);
        return keep({ x: Math.min(W - half, Math.max(x + half, x + (w - nw * k) * 0.5 + fx * nw * k)), y: Math.max(60, (h - nh * k) * 0.4 + fy * nh * k) });
      }
      const { shot, into } = shotNow(), box = cover(room.w, room.h, film.w, film.h, ...posOf(shot), shot.zoom), left = room.x + box.x;
      // While the film runs each face gets its share of the shot; over the still, the focus goes round by the clock.
      const n = showing ? shot.visit.reduce((m, v, i) => (into >= v.from ? i : m), 0) : face % shot.visit.length, p = shot.visit[n].at;
      goal = shot.scene;
      say(shot);
      return clear(keep({ x: Math.min(W - half, Math.max(half, left + p[0] * box.w)), y: box.y + p[1] * box.h }));
    };
    const ring = el.querySelector<HTMLElement>('.ln-ring')!, story = el.querySelector<HTMLElement>('.ln-story')!;
    // Written on the two things that move, not on the section, so the rest of the hero is not styled again on every frame.
    const place = () => {
      ring.style.transform = `translate3d(${(at.x - rad).toFixed(1)}px, ${(at.y - rad).toFixed(1)}px, 0)`;
      ring.style.setProperty('--fr', `${rad.toFixed(1)}px`);
      ring.toggleAttribute('data-over', shape === 'wide' && at.x - half < edge);
      if (!airRef.current) return;
      el.querySelectorAll<HTMLElement>('.ln-sharp').forEach((sharp) => {
        sharp.style.setProperty('--fx', `${at.x.toFixed(1)}px`);
        sharp.style.setProperty('--fy', `${at.y.toFixed(1)}px`);
        sharp.style.setProperty('--fr', `${rad.toFixed(1)}px`);
      });
    };
    /** Near the top edge the frame is a little smaller, so all four corners stay in view and the face stays in the middle. */
    const fit = () => (performance.now() - steered > HOLD ? Math.max(R * 0.45, Math.min(R, (to.y - (shape === 'tall' || airRef.current ? 44 : 10)) / 0.6)) : R);
    const measure = () => {
      const fresh = W === 0;
      W = el.clientWidth; H = el.clientHeight;
      R = shape === 'tall' ? Math.min(W * 0.34, H * 0.22) : Math.min(W * (W < 1024 ? 0.2 : 0.34), H * 0.3);
      half = R * 0.6; low = H - words.offsetHeight;
      edge = Math.max(0, ...[...words.querySelectorAll('h1, p, .ln-acts, .ln-onair')].map((n) => n.getBoundingClientRect().right - el.getBoundingClientRect().left)) || 0;
      el.style.setProperty('--low', `${words.offsetHeight}px`);
      el.style.setProperty('--fr', `${R.toFixed(0)}px`);
      Object.assign(room, { w: scene.clientWidth, h: scene.clientHeight, x: scene.offsetLeft });
      frame(shotNow().shot);
      if (fresh || performance.now() - steered > HOLD) Object.assign(to, faceNow());
      if (fresh) { Object.assign(at, to); rad = fit(); place(); }
    };

    const tick = (now: number) => {
      raf = 0;
      if (dead || !onScreen) return;
      const dt = Math.min(50, now - (last || now)); last = now;
      const free = now - steered > HOLD, air = airRef.current;
      if (free && !stopRef.current && now > turn) {
        face += 1; turn = now + HOLD;
      }
      if (free) Object.assign(to, faceNow());
      if (showing) story.style.setProperty('--p', (shotNow().into / LEN).toFixed(3));
      // At a cut the frame is on the next face at once.
      if (goal !== was) { was = goal; if (free && showing && !air) { Object.assign(at, to); rad = fit(); place(); } }
      const k = 1 - Math.exp(-dt / (free ? 260 : 70));
      const dx = to.x - at.x, dy = to.y - at.y, far = Math.hypot(dx, dy);
      at.x += dx * k; at.y += dy * k;
      const grow = fit() - rad;
      rad += grow * k;
      still = far < R * 0.3 ? still + dt : 0;
      if (still > 140 !== locked) { locked = !locked; el.toggleAttribute('data-locked', locked); }
      if (far > 0.1 || Math.abs(grow) > 0.2) place();
      // While the film runs every frame is looked at, so that a new scene is framed at once.
      if (far > 0.1 || still <= 140 || Math.abs(grow) > 0.2 || (showing && !vid.paused && !air)) go();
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
      onScreen = e.isIntersecting; last = 0;
      if (onScreen && begun && !stopRef.current) void vid.play().catch(() => {});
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
    // The words and buttons are already working. The film starts at the first touch, or once the page has settled.
    const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    /** The film shows once it really has a picture. Until then, and whenever it cannot play, the still under it stays. */
    const seen = () => { if (vid.currentTime > 0 && !showing) { showing = true; el.setAttribute('data-film', ''); go(); } };
    const names = vid.canPlayType('video/webm; codecs="vp9"') ? ['webm', 'mp4'] : ['mp4'];
    const load = () => { vid.src = `/landing/hero-${shape}.${names[0]}`; vid.load(); void vid.play().catch(() => {}); };
    const failed = () => { showing = false; el.removeAttribute('data-film'); names.shift(); if (names.length && !dead) load(); else go(); };
    /** Back from another tab. */
    const back = () => {
      if (document.hidden) return;
      last = 0;
      if (begun && onScreen && !stopRef.current) void vid.play().catch(() => {});
      go();
    };
    document.addEventListener('visibilitychange', back);
    vid.addEventListener('timeupdate', seen);
    /** A segment of the story was pressed: that scene, from its beginning. */
    const jump = (e: Event) => { if (showing) { vid.currentTime = (e as CustomEvent<number>).detail * LEN + 0.02; steered = -HOLD; } };
    el.addEventListener('lens-scene', jump);
    vid.addEventListener('seeked', go);
    vid.addEventListener('error', failed);
    const start = () => {
      if (dead || saver || begun || stopRef.current) return; // somebody who wants stillness keeps the still
      begun = true;
      load();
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
      vid.removeEventListener('timeupdate', seen);
      vid.removeEventListener('seeked', go);
      el.removeEventListener('lens-scene', jump);
      vid.removeEventListener('error', failed);
      first.forEach((n) => window.removeEventListener(n, start));
      el.removeEventListener('pointermove', steer);
      el.removeEventListener('pointerdown', steer);
      el.removeEventListener('lens-wake', wake);
      vid.pause();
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
      <div className="ln-scene" data-top={shot.top} role="img" aria-label={c.hero.scene}>
        <picture>
          <source media="(max-width: 767px)" type="image/avif" srcSet="/landing/hero-tall.avif" />
          <source media="(max-width: 767px)" srcSet="/landing/hero-tall.webp" />
          <source type="image/avif" srcSet="/landing/hero-wide.avif" />
          <img src="/landing/hero-wide.webp" alt="" width={1920} height={1080} fetchPriority="high" />
        </picture>
        <video ref={video} muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1} />
        <i key={shot.scene} className="ln-shutter" />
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
      <div className="ln-ring" data-own={(!onAir && shot.own) || undefined} aria-hidden="true"><i /><i /><i /><i />{onAir && <span>{c.now.live}</span>}</div>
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
      <div className="ln-story" hidden={onAir} data-top={shot.top}>
        <a href={LEADS[shot.scene]} onPointerEnter={(e) => e.pointerType === 'mouse' && setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={(e) => e.currentTarget.matches(':focus-visible') && setHeld(true)} onBlur={() => setHeld(false)}>
          <b key={shot.scene} className="ln-ink">{c.hero.scenes[shot.scene]}</b>
          <span>{c.hero.leads[shot.scene]} <i aria-hidden="true">›</i></span>
        </a>
        <div role="group" aria-label={c.hero.story}>
          {FILMS.wide.shots.map((x, n) => <button key={x.scene} type="button" className="ck-keep-radius" aria-label={c.hero.scenes[x.scene]} title={c.hero.scenes[x.scene]} aria-current={x.scene === shot.scene || undefined} data-done={n < FILMS.wide.shots.findIndex((y) => y.scene === shot.scene) || undefined} onClick={() => root.current?.dispatchEvent(new CustomEvent('lens-scene', { detail: n }))}><i /></button>)}
        </div>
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
