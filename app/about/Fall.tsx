'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { useCalm } from '../landing/hooks';
import Title from '../landing/Title';
import { useAbout } from './copy';
import { apart, between, createEarth, seen, sunAt, turn, type Earth, type Spot } from './earth';

export const KIGALI: Spot = { lon: 30.0619, lat: -1.9441 };
/** Places only to show what time it is there. Nothing on the page says that we have people or viewers in them. */
export const CITIES: ({ id: string; zone: string } & Spot)[] = [
  { id: 'Brussels', zone: 'Europe/Brussels', lon: 4.35, lat: 50.85 }, { id: 'London', zone: 'Europe/London', lon: -.13, lat: 51.51 }, { id: 'Toronto', zone: 'America/Toronto', lon: -79.38, lat: 43.65 }, { id: 'NewYork', zone: 'America/New_York', lon: -74, lat: 40.71 },
  { id: 'Dubai', zone: 'Asia/Dubai', lon: 55.27, lat: 25.2 }, { id: 'Johannesburg', zone: 'Africa/Johannesburg', lon: 28.05, lat: -26.2 }, { id: 'Beijing', zone: 'Asia/Shanghai', lon: 116.4, lat: 39.9 }, { id: 'Sydney', zone: 'Australia/Sydney', lon: 151.2, lat: -33.87 },
];
const DAY = 864e5, HOUR = 36e5;
/** Kigali is two hours ahead of UTC all year. Midnight there, on the day of that moment. */
export const midnight = (ms: number) => Math.floor((ms + 2 * HOUR) / DAY) * DAY - 2 * HOUR;
export const clock = (ms: number, zone: string, locale: string) => new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : locale, { hour: 'numeric', minute: '2-digit', timeZone: zone }).format(ms);
/** -1, 0 or 1: the day it is there, seen from Kigali. */
export const dayThere = (ms: number, zone: string) => { const d = (z: string) => Date.parse(new Intl.DateTimeFormat('en-CA', { timeZone: z, year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms)); return Math.sign(d(zone) - d('Africa/Kigali')); };

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), part = (p: number, a: number, b: number) => clamp((p - a) / (b - a)), ease = (x: number) => x * x * (3 - 2 * x), mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** How far away one is on the way down, in metres, at a share of the way. */
const WAY: [number, number][] = [[0, 2e7], [.17, 6e5], [.27, 2600], [.42, 900], [.56, 14], [.7, 9], [.83, .6], [1, .6]];
export function distance(p: number): number { let i = 1; while (i < WAY.length - 1 && p > WAY[i][0]) i++; const [a, x] = WAY[i - 1], [b, y] = WAY[i]; return Math.exp(mix(Math.log(x), Math.log(y), part(p, a, b))); }
export function said(m: number, locale: string): string { const n = (v: number, d = 0) => v.toLocaleString(locale === 'en' ? 'en-US' : locale, { maximumFractionDigits: d }); return m >= 1000 ? `${n(m >= 1e5 ? Math.round(m / 1e5) * 100 : m / 1000, m < 1e4 ? 1 : 0)} km` : m >= 1 ? `${n(m)} m` : `${n(m * 100)} cm`; }

/** When each thing is there. Each picture opens inside the one before, at the point one is falling towards. */
const FOG = [.105, .19, .235, .325], FIRST = [.42, .56], SECOND = [.7, .83];
const never = () => () => {};

/**
 * One fall from space to one smile. The Earth can be turned and its hour moved; scrolling lets go of it, through the clouds onto Kigali,
 * into an evening, to a face. The pictures are only moved and scaled, so a simple phone keeps up.
 */
export default function Fall() {
  const { c, locale } = useAbout(), calm = useCalm(), mounted = useSyncExternalStore(never, () => true, () => false);
  const [hour, setHour] = useState<number | null>(null), [city, setCity] = useState<string | null>(null), [drawn, setDrawn] = useState(false), [touched, setTouched] = useState(false), [, tick] = useState(0), [near, setNear] = useState(false), drawnRef = useRef(false);
  const root = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), lines = useRef<HTMLCanvasElement>(null), still = useRef<HTMLSpanElement>(null), far = useRef<HTMLElement>(null), home = useRef<HTMLSpanElement>(null), away = useRef<HTMLSpanElement>(null);
  const wish = useRef({ hour, city, calm, locale, touched }); wish.current = { hour, city, calm, locale, touched }; // eslint-disable-line react-hooks/refs
  const now = mounted ? Date.now() : 0, at = hour == null ? now : midnight(now) + hour * 6e4, spot = CITIES.find((x) => x.id === city); // eslint-disable-line react-hooks/purity
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30_000); return () => clearInterval(t); }, []);
  // The pictures of the way down are fetched when somebody sets out, or once the Earth has been there for a while.
  useEffect(() => { if (!drawn) return; const t = setTimeout(() => setNear(true), 6000); return () => clearTimeout(t); }, [drawn]);
  // Until somebody touches it, it shows one city after the other by itself.
  useEffect(() => {
    if (touched || calm) return; let i = 0;
    const next = () => { if (!document.hidden && window.scrollY < window.innerHeight * .3) setCity(CITIES[i++ % CITIES.length].id); }, first = setTimeout(next, 2200), t = setInterval(next, 5200);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [touched, calm]);

  useEffect(() => {
    const el = root.current!, box = stage.current!, cv = canvas.current!, ink = lines.current!, g = ink.getContext('2d');
    let earth: Earth | null = null, on = true, raf = 0, W = 0, H = 0, last = 0, shown = '', line = 0, k = 1, p = 0, asked = false;
    const disc = { x: 0, y: 0, r: 1 }, look = { lon: KIGALI.lon - 14, lat: 8 }, aim = { lon: KIGALI.lon, lat: 6 }, spin = { lon: 0, lat: 0 }; let held = false, free = 0, sunMs = 0, slow = 16, chosen: string | null = null;
    const $ = (s: string) => box.querySelector<HTMLElement>(s)!, scenes = { kigali: $('[data-scene="kigali"]'), dance: $('[data-scene="dance"]'), smile: $('[data-scene="smile"]') }, texts = { top: $('.ab-top'), kigali: $('[data-at="kigali"]'), dance: $('[data-at="dance"]'), smile: $('[data-at="smile"]') }, fog = $('.ab-fog'), space = $('.ab-space'), meter = $('.ab-far');
    const measure = () => {
      W = box.clientWidth; H = box.clientHeight; const b = still.current!.getBoundingClientRect(), s = box.getBoundingClientRect(); disc.r = b.width / 2; disc.x = b.left - s.left + disc.r; disc.y = b.top - s.top + disc.r;
      earth?.resize(); k = Math.min(window.devicePixelRatio || 1, 2); ink.width = W * k; ink.height = H * k; paint();
    };
    /** Something that comes and goes: its strength, and nothing in it can be pressed while it is away. */
    const show = (n: HTMLElement, a: number, y = 0) => { n.style.opacity = a.toFixed(3); n.style.visibility = a < .01 ? 'hidden' : 'visible'; n.style.translate = `0 ${y.toFixed(1)}px`; if (a > .5 === n.inert) n.inert = a <= .5; };
    /** One picture opens in the other like a lens: from a small round to the whole stage, while what is in it comes nearer. */
    const open = (n: HTMLElement, t: number, fx: number, fy: number, grow: number) => {
      n.style.visibility = t <= 0 ? 'hidden' : 'visible'; if (t <= 0) return; const { calm: still } = wish.current, e = ease(t), R = Math.hypot(Math.max(fx, 1 - fx) * W, Math.max(fy, 1 - fy) * H), pic = n.firstElementChild as HTMLElement;
      if (still) { n.style.opacity = String(e); n.style.clipPath = 'none'; pic.style.transform = 'none'; return; }
      const c0 = Math.pow(e, 1.7) * (R + 6); n.style.opacity = '1'; n.style.clipPath = t >= 1 ? 'none' : `circle(${c0.toFixed(1)}px at ${(fx * 100).toFixed(1)}% ${(fy * 100).toFixed(1)}%)`; const edge = Math.min(fx * W, (1 - fx) * W, fy * H, (1 - fy) * H); // never so small that its own edge shows in the lens
      pic.style.transform = `scale(${(Math.max(mix(.3, 1, Math.pow(e, .8)), Math.min(1, (c0 / edge) * 1.03)) * grow).toFixed(4)})`;
      const ring = n.nextElementSibling as HTMLElement; ring.style.opacity = t < 1 ? String(clamp(t * 9) * (1 - part(t, .72, 1))) : '0'; if (t < 1) { ring.style.width = ring.style.height = `${(c0 * 2).toFixed(1)}px`; ring.style.transform = `translate(${(fx * W - c0).toFixed(1)}px, ${(fy * H - c0).toFixed(1)}px)`; }
    };
    /** The pictures and the words, for where the page stands. */
    const paint = () => {
      const s = el.getBoundingClientRect(), top = parseFloat(getComputedStyle(box).top) || 0; p = clamp((top - s.top) / Math.max(1, s.height - H)); const { calm: quiet, locale: l } = wish.current, tall = W < 720;
      const mist = Math.min(part(p, FOG[0], FOG[1]), 1 - part(p, FOG[2], FOG[3])); fog.style.opacity = ease(mist).toFixed(3); fog.style.visibility = mist > 0 ? 'visible' : 'hidden'; if (!quiet) fog.style.transform = `scale(${(1 + part(p, FOG[0], FOG[3]) * 1.5).toFixed(3)})`;
      space.style.visibility = p < FOG[2] ? 'visible' : 'hidden';
      const kig = p > FOG[1] - .005; scenes.kigali.style.visibility = kig ? 'visible' : 'hidden'; const a = tall ? [.5, .455] : [.583, .44], b = tall ? [.6, .43] : [.575, .42];
      if (kig && !quiet) { const z = part(p, FOG[1], FIRST[1]), pic = scenes.kigali.firstElementChild as HTMLElement; pic.style.transformOrigin = `${a[0] * 100}% ${a[1] * 100}%`; pic.style.transform = `scale(${(1.02 + z * .3 + Math.pow(part(p, FIRST[0], FIRST[1]), 2) * 1.1).toFixed(4)})`; }
      const d = part(p, FIRST[0], FIRST[1]), f = part(p, SECOND[0], SECOND[1]); (scenes.dance.firstElementChild as HTMLElement).style.transformOrigin = d < 1 ? `${a[0] * 100}% ${a[1] * 100}%` : `${b[0] * 100}% ${b[1] * 100}%`; (scenes.smile.firstElementChild as HTMLElement).style.transformOrigin = `${b[0] * 100}% ${b[1] * 100}%`;
      open(scenes.dance, d, a[0], a[1], 1 + part(p, FIRST[1], SECOND[1]) * .22 + Math.pow(f, 2) * 1.2); open(scenes.smile, f, b[0], b[1], 1);
      scenes.smile.toggleAttribute('data-found', p > SECOND[1] + .02);
      show(texts.top, 1 - part(p, .015, .1), quiet ? 0 : -part(p, 0, .1) * 60); show(texts.kigali, Math.min(part(p, .29, .33), 1 - part(p, .41, .45)), quiet ? 0 : (1 - part(p, .29, .34)) * 30); show(texts.dance, Math.min(part(p, .55, .59), 1 - part(p, .69, .73)), quiet ? 0 : (1 - part(p, .55, .6)) * 30); show(texts.smile, part(p, .82, .87), quiet ? 0 : (1 - part(p, .82, .88)) * 30);
      const t = said(distance(p), l); if (t !== shown && far.current) { shown = t; far.current.textContent = t; } meter.style.opacity = String(part(p, .02, .06) * (1 - part(p, .9, .95)));
      if (!asked && p > .004) { asked = true; setNear(true); }
      wake();
    };
    const frame = (t: number) => {
      raf = 0; const dt = Math.min(50, t - (last || t)); last = t; if (!on || document.hidden || p > FOG[2]) { last = 0; return; }
      const w = wish.current, target = CITIES.find((x) => x.id === w.city), z = ease(part(p, .01, FOG[1]));
      // The sun goes to its new place instead of jumping there.
      const want = w.hour == null ? Date.now() : midnight(Date.now()) + w.hour * 6e4; sunMs = !sunMs || w.calm ? want : Math.abs(want - sunMs) < 2e4 ? want : mix(sunMs, want, 1 - Math.exp(-dt / 130));
      // A computer that falls behind draws fewer points and stays smooth.
      if (dt > 0) slow = mix(slow, dt, .06); if (slow > 27 && drawnRef.current) { slow = 16; earth?.coarser(); }
      if (w.city !== chosen) { chosen = w.city; if (w.touched) free = spin.lon = spin.lat = 0; }
      if (!held) {
        if (Math.abs(spin.lon) + Math.abs(spin.lat) > .002) { look.lon += spin.lon * dt; look.lat = clamp(look.lat + spin.lat * dt, -70, 70); const q = Math.exp(-dt / 420); spin.lon *= q; spin.lat *= q; }
        else if (t > free) { const m = target ? between(KIGALI, target, .5) : KIGALI, sway = w.calm ? 0 : Math.sin(t / 5200) * 4; aim.lon = m.lon + sway; aim.lat = target ? clamp(m.lat * .8, -30, 38) : 6; const q = 1 - Math.exp(-dt / (w.calm ? 1 : 620)); look.lon += turn(aim.lon - look.lon) * q; look.lat += (aim.lat - look.lat) * q; }
      }
      const face = { lon: look.lon + turn(KIGALI.lon - look.lon) * z, lat: mix(look.lat, KIGALI.lat, z) }, R = Math.max(W, H) * 2.2, v = { ...face, x: mix(disc.x, W / 2, z), y: mix(disc.y, H / 2, z), r: disc.r * Math.pow(R / disc.r, z), sun: sunAt(sunMs), drift: w.calm ? .1 : .1 + t / 2.4e6, clouds: 1 };
      earth?.draw(v);
      if (g) {
        g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); const fade = 1 - part(p, .05, .15), here = seen(v, KIGALI);
        if (shown !== '' && w.city !== (ink.dataset.c ?? '')) { ink.dataset.c = w.city ?? ''; line = 0; } line = w.calm ? 1 : Math.min(1, line + dt / 1150);
        if (target && fade > 0) {
          const high = Math.min(.36, apart(KIGALI, target) / 330), pts = Array.from({ length: 61 }, (_, i) => { const s = i / 60; return seen(v, between(KIGALI, target, s), Math.sin(s * Math.PI) * high); }), n = Math.max(1, Math.round(ease(line) * 60)), hid = (q: { x: number; y: number; z: number }) => q.z < 0 && Math.hypot(q.x - v.x, q.y - v.y) < v.r;
          const grad = g.createLinearGradient(here.x, here.y, pts[60].x, pts[60].y); grad.addColorStop(0, '#ff6363'); grad.addColorStop(.55, '#ff8fc6'); grad.addColorStop(1, '#a9dcff'); g.lineCap = 'round';
          for (const [wide, al] of [[7, .2], [2.2, 1]]) { g.globalAlpha = al * fade; g.lineWidth = wide; g.strokeStyle = grad; g.beginPath(); let pen = false; for (let i = 0; i <= n; i++) { const q = pts[i]; if (hid(q)) { pen = false; continue; } if (pen) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); pen = true; } g.stroke(); }
          if (line >= 1 && !w.calm) for (const o of [0, .5]) { const q = pts[Math.floor((((t / 2600 + o) % 1)) * 60)]; if (!hid(q)) { g.globalAlpha = fade; g.fillStyle = '#fff'; g.beginPath(); g.arc(q.x, q.y, 2.6, 0, 7); g.fill(); } }
        }
        if (here.z > 0 && fade > 0) { const beat = w.calm ? .4 : (t / 1900) % 1; g.globalAlpha = (1 - beat) * .8 * fade; g.strokeStyle = '#ff6363'; g.lineWidth = 2; g.beginPath(); g.arc(here.x, here.y, 5 + beat * 17, 0, 7); g.stroke(); g.globalAlpha = fade; g.fillStyle = '#fff'; g.beginPath(); g.arc(here.x, here.y, 5, 0, 7); g.fill(); g.fillStyle = '#ff3f6f'; g.beginPath(); g.arc(here.x, here.y, 3.2, 0, 7); g.fill(); }
        g.globalAlpha = 1; const put = (n: HTMLElement | null, q: { x: number; y: number; z: number } | null, s: number) => { if (!n) return; const vis = q && q.z > .02 && s > .4; n.style.opacity = vis ? String(fade) : '0'; if (q) n.style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px)`; };
        put(home.current, here, 1); const there = target ? seen(v, target) : null; put(away.current, there, line); if (away.current && there) away.current.dataset.side = there.y > here.y ? 'under' : 'over';
        if (there && target && line >= .98 && there.z > .02) { g.globalAlpha = fade; g.fillStyle = '#a9dcff'; g.beginPath(); g.arc(there.x, there.y, 4, 0, 7); g.fill(); }
      }
      raf = requestAnimationFrame(frame);
    };
    const wake = () => { if (!raf && on && p <= FOG[2]) raf = requestAnimationFrame(frame); };
    earth = createEarth(cv, () => { drawnRef.current = true; setDrawn(true); if (W > 1000 && !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData) setTimeout(() => earth?.finer(), 1500); }, () => { drawnRef.current = false; setDrawn(false); });
    let from: { x: number; y: number; t: number } | null = null;
    const down = (e: PointerEvent) => { from = { x: e.clientX, y: e.clientY, t: e.timeStamp }; held = true; spin.lon = spin.lat = 0; cv.setPointerCapture(e.pointerId); }, move = (e: PointerEvent) => { if (!from) return; const dx = e.clientX - from.x, dy = e.clientY - from.y, dt = Math.max(8, e.timeStamp - from.t), q = 57.3 / disc.r; look.lon -= dx * q; look.lat = clamp(look.lat + dy * q, -70, 70); spin.lon = mix(spin.lon, (-dx * q) / dt, .5); spin.lat = mix(spin.lat, (dy * q) / dt, .5); from = { x: e.clientX, y: e.clientY, t: e.timeStamp }; free = performance.now() + 6000; if (!wish.current.touched && Math.abs(dx) + Math.abs(dy) > 1) setTouched(true); }, up = () => { from = null; held = false; free = performance.now() + 6000; };
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    const see = new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) paint(); }), size = new ResizeObserver(measure), hid = () => { if (!document.hidden) wake(); };
    see.observe(el); size.observe(box); window.addEventListener('scroll', paint, { passive: true }); document.addEventListener('visibilitychange', hid); measure();
    return () => { on = false; cancelAnimationFrame(raf); see.disconnect(); size.disconnect(); window.removeEventListener('scroll', paint); document.removeEventListener('visibilitychange', hid); cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); earth?.end(); };
  }, []);

  const pick = (id: string) => { setTouched(true); setCity((o) => (o === id && touched ? null : id)); };
  const minutes = hour ?? (mounted ? Math.floor((now - midnight(now)) / 6e4) : 0), here = mounted ? clock(at, 'Africa/Kigali', locale) : '';
  const scene = (id: 'kigali' | 'dance' | 'smile') => <picture>{near && <><source media="(max-width: 719px)" srcSet={`/about/${id}-t.webp`} /><img src={`/about/${id}.webp`} alt="" decoding="async" /></>}</picture>;
  return (
    <section ref={root} className="ab-fall" data-drawn={drawn || undefined}>
      <div ref={stage} className="ab-stage">
        <div className="ab-space">
          <span ref={still} className="ab-still" aria-hidden="true"><img src="/about/earth-still.webp" alt="" fetchPriority="high" /></span>
          <canvas ref={canvas} role="img" aria-label={c.earth} />
          <canvas ref={lines} className="ab-lines" aria-hidden="true" />
          <span ref={home} className="ab-pin" aria-hidden="true"><b>Kigali</b>{here && <i>{here}</i>}</span>
          <span ref={away} className="ab-pin" aria-hidden="true">{spot && <><b>{c.names[spot.id]}</b>{mounted && <i>{clock(at, spot.zone, locale)}</i>}</>}</span>
        </div>
        <div className="ab-scene" data-scene="kigali">{scene('kigali')}</div>
        <div className="ab-scene" data-scene="dance">{scene('dance')}</div><i className="ab-ring" aria-hidden="true" />
        <div className="ab-scene" data-scene="smile">{scene('smile')}<span className="ab-found" aria-hidden="true"><i /><i /><i /><i /></span></div><i className="ab-ring" aria-hidden="true" />
        <div className="ab-fog" aria-hidden="true" />

        <div className="ab-words ab-top">
          <Title as="h1" text={c.title} /><p>{c.line}</p>
          <div className="ab-sky">
            <div className="ab-hour">
              <label htmlFor="ab-hour">{mounted ? c.at(here) : c.hour}</label>{hour != null && <button type="button" className="ln-text" onClick={() => setHour(null)}>{c.now}</button>}
              <input id="ab-hour" type="range" min={0} max={1435} step={5} value={minutes} aria-valuetext={here || undefined} style={{ '--t': minutes / 1435 } as CSSProperties} onChange={(e) => { setTouched(true); setHour(+e.target.value); }} />
            </div>
            <div className="ab-cities" role="group" aria-label={c.cities}>{CITIES.map((x) => <button key={x.id} type="button" aria-pressed={city === x.id} onClick={() => pick(x.id)}><b>{c.names[x.id]}</b><span>{mounted ? clock(at, x.zone, locale) : ' '}</span></button>)}</div>
            <p className="ab-there" aria-live={touched ? 'polite' : 'off'}>{spot && mounted ? c.there(here, c.names[spot.id], clock(at, spot.zone, locale), c.days[String(dayThere(at, spot.zone))]) : c.drag}</p>
          </div>
        </div>
        <div className="ab-words" data-at="kigali"><Title text={c.begin[0]} /><p>{c.begin[1]}</p></div>
        <div className="ab-words" data-at="dance"><Title text={c.dance[0]} /><p>{c.dance[1]}</p><Link className="ln-btn ln-btn-pink" href="/user/events">{c.dance[2]}</Link></div>
        <div className="ab-words" data-at="smile"><Title text={c.smile[0]} /><p>{c.smile[1]}</p><Link className="ln-btn ln-btn-pink" href="/user/find-my-photos">{c.smile[2]}</Link></div>
        <p className="ab-far" aria-hidden="true"><b ref={far} /><span>{c.far}</span></p>
      </div>
    </section>
  );
}
