'use client';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { useLive } from '@/lib/live/liveNow';
import { work } from './cards';
import { useCopy } from './copy';
import { createHills, type Hills, type Look } from './hills';
import type { Town } from './data';
import { useCalm, useSeen } from './hooks';
import Title from './Title';
import { CITIES, createDots, createPoints, flat, KIGALI, toScreen, TOWNS, unpack, type Points, type View } from './world';

/** Which side of its dot a town's name stands, so that neighbours do not write over each other. */
const SIDE: Record<string, string> = { Musanze: 'l', Rubavu: 'l', Muhanga: 'l', Huye: 'l', Kigali: 't' };
/** Narrower than this the words stand under the map (same width as in landing.css). */
const STACKED = 1200;
/** The globe turns for one and a half seconds, long enough to be noticed, and opens into the map as Africa comes round to the front. */
const SPIN = 1500, OPENING = 1500, PACE = (2 * Math.PI) / 5000;
const LIGHT = ['#ffffff', '#7CCBFF', '#FF6363', '#F20C8F'];
interface Frame { lon: number; lat: number; scale: number; x: number; y: number }
/** Which of the two zoom buttons has nowhere further to go. */
type Ends = { in: boolean; out: boolean };
interface Engine {
  /** Brings a place to a point of the box, at so many pixels to the radian. */
  show: (lon: number, lat: number, scale: number, x: number, y: number) => void;
  home: () => void;
  /** One step in (1) or out (-1). Nobody can drag, so every step keeps Kigali on the way between the world and the country. */
  step: (way: 1 | -1, country: Frame, spot: [number, number]) => Ends;
  send: (city: number) => void;
  /** Puts the light on a town. */
  pick: (town: string | null) => void;
  waves: (at: [number, number][]) => void;
}

/** The world with Kigali as its brightest point. It cannot be dragged. The buttons go into Rwanda, where the towns our photographers work in appear, all at once or step by step. */
export default function Where({ towns }: { towns: Town[] }) {
  const c = useCopy();
  const calm = useCalm();
  const live = useLive();
  const box = useRef<HTMLDivElement>(null);
  const dots = useRef<HTMLCanvasElement>(null);
  const lines = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const crowd = useRef<Record<string, number>>({});
  const near = useSeen(box, { margin: '500px', once: true });
  const [inside, setInside] = useState(false);
  const [town, setTown] = useState<string | null>(null);
  const [city, setCity] = useState<string | null>(null);
  const [ends, setEnds] = useState<Ends>({ in: false, out: true });
  const known = towns.filter((t) => TOWNS[t.name]);
  const here = known.find((t) => t.name === town);
  useEffect(() => { crowd.current = Object.fromEntries(towns.map((t) => [t.name, t.count])); }, [towns]);

  useEffect(() => {
    const el = box.current, dc = dots.current, lc = lines.current;
    if (!near || !el || !dc || !lc) return;
    const g = lc.getContext('2d');
    if (!g) return;
    let dead = false, raf = 0, on = false, points: Points | null = null, byDot: ReturnType<typeof createDots> | null = null, began = 0, opens = 0, ready = false, wasInside = false, dpr = 1, drawnAt = 0;
    const v: View = { W: 1, H: 1, cx: 0, cy: 0, k: 100, mx: 0, my: 0, bend: calm ? 0 : 1, turn: -0.9, near: 0 };
    const to = { cx: 0, cy: 0, zoom: 1 };
    const say = el.parentElement?.querySelector<HTMLElement>('.wm-say');
    let k0 = 100, zoom = 1, words = 0, wave: [number, number][] = [];
    const sent: { i: number; at: number }[] = [];
    let hills: Hills | null = null, chosen: string | null = null, chosenAt = 0, px = 0, py = 0;
    const look: Look = { rise: 0, yaw: 0, tilt: 0.86, light: null, since: 9 };
    const nodes = [...el.querySelectorAll<HTMLElement>('[data-lon]')];
    const [hx, hy] = flat(14, 12);

    // One soft dot per colour, stamped wherever light is needed; a blur on every frame would be far slower.
    const glow = LIGHT.map((col) => {
      const s = document.createElement('canvas'); s.width = s.height = 64;
      const x = s.getContext('2d')!, r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, '#fff'); r.addColorStop(0.18, col); r.addColorStop(0.45, `${col}55`); r.addColorStop(1, `${col}00`);
      x.fillStyle = r; x.fillRect(0, 0, 64, 64);
      return s;
    });
    const stamp = (i: number, x: number, y: number, r: number, a: number) => { g.globalAlpha = Math.max(0, Math.min(1, a)); g.drawImage(glow[i], x - r, y - r, r * 2, r * 2); };

    const size = () => {
      const phone = el.clientWidth < 768, stacked = window.innerWidth < STACKED;
      v.W = el.clientWidth; v.H = el.clientHeight; dpr = Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2);
      for (const cv of [dc, lc]) { cv.width = Math.round(v.W * dpr); cv.height = Math.round(v.H * dpr); }
      // Beside the words the world has the room to the right of them, and nothing of it is drawn behind them.
      words = stacked || !say ? 0 : say.getBoundingClientRect().right - el.getBoundingClientRect().left + 14;
      el.style.setProperty('--words', `${words}px`);
      // Nobody can drag the map, so the whole of it is in view at every size.
      k0 = phone ? v.W / 4.75 : stacked ? Math.min(v.W / 4.75, v.H / 2.2) : Math.min((v.W - words - 30) / 5.2, v.H / 2.35);
      v.mx = stacked ? v.W * 0.5 : (words + v.W) / 2 + 10; v.my = phone ? v.H * 0.52 : stacked ? v.H * 0.45 : v.H * 0.53;
    };
    const limit = () => {
      to.zoom = Math.min(200, Math.max(1, to.zoom));
      to.cx = Math.max(-2.7, Math.min(2.7, to.cx)); to.cy = Math.max(-1.3, Math.min(0.95, to.cy));
    };

    const paint = (now: number) => {
      const time = now / 1000;
      v.k = k0 * zoom;
      const phone = v.W < 768, close = Math.max(0, Math.min(1, (Math.log(zoom) - 2.6) / 1.2)), far = 1 - close, flatness = 1 - v.bend;
      v.near = close;
      points?.draw(v, calm ? 1 : time, dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, v.W, v.H);
      if (!points) byDot?.(g, v, time, dpr);
      g.globalCompositeOperation = 'lighter';
      // The country tips back and its hills rise as we come close; it sways a little, and leans towards the pointer.
      look.rise = close * close * (3 - 2 * close);
      look.yaw += ((calm ? 0 : Math.sin(time * 0.32) * 0.07) + px * 0.2 - look.yaw) * (calm ? 1 : 0.06); look.tilt += (0.86 + py * 0.1 - look.tilt) * 0.06;
      look.light = chosen ? TOWNS[chosen] : null; look.since = calm ? 9 : (now - chosenAt) / 1000;
      const spot = (lon: number, lat: number): [number, number] => { if (!hills || close <= 0) return toScreen(v, lon, lat); const p = hills.at(v, look, lon, lat); return [p[0], p[1]]; };
      if (hills && close > 0) { hills.draw(g, v, look, calm ? 1 : time, dpr); g.globalCompositeOperation = 'lighter'; }
      const [ox, oy] = spot(KIGALI.lon, KIGALI.lat);
      /** How far the light over a town reaches up: more photographers, more light. */
      const beam = (name: string) => (26 + 20 * Math.log2((crowd.current[name] ?? 0) + 1)) * Math.min(1, v.k / 9000) * look.rise;
      const seen = Math.max(0, (flatness - 0.7) / 0.3) * far;
      if (seen > 0.01) CITIES.forEach((p, i) => {
        const [x, y] = toScreen(v, p.lon, p.lat), d = Math.hypot(x - ox, y - oy), qx = (ox + x) / 2, qy = (oy + y) / 2 - d * 0.32;
        const grow = calm ? 1 : Math.min(1, Math.max(0, (now - opens - OPENING * 0.75 - i * 90) / 900));
        if (!grow) return;
        const col = i % LIGHT.length;
        const at = (t: number): [number, number] => [(1 - t) * (1 - t) * ox + 2 * (1 - t) * t * qx + t * t * x, (1 - t) * (1 - t) * oy + 2 * (1 - t) * t * qy + t * t * y];
        g.globalAlpha = 0.3 * seen; g.strokeStyle = LIGHT[col]; g.lineWidth = 1;
        g.beginPath(); g.moveTo(ox, oy);
        const steps = phone ? 18 : 30;
        for (let s = 1; s <= steps * grow; s++) g.lineTo(...at(s / steps));
        g.stroke();
        if (!calm && grow === 1) for (let n = 0; n < (phone ? 1 : 2); n++) {
          const t = (time * (0.11 + (i % 5) * 0.017) + i * 0.37 + n * 0.5) % 1;
          for (let tail = 0; tail < 5; tail++) { const q = t - tail * 0.014; if (q > 0) stamp(col, ...at(q), (phone ? 5 : 6) - tail * 0.8, (0.9 - tail * 0.17) * seen); }
        }
        const tw = calm ? 0.8 : 0.55 + 0.45 * Math.sin(time * (0.7 + (i % 7) * 0.31) + i * 2.1);
        stamp(col, x, y, (phone ? 8 : 11) + tw * 4, (0.35 + tw * 0.5) * seen * grow);
      });
      for (const s of [...sent]) {
        const p = CITIES[s.i], t = (now - s.at) / 1300, [x, y] = toScreen(v, p.lon, p.lat), d = Math.hypot(x - ox, y - oy), qx = (ox + x) / 2, qy = (oy + y) / 2 - d * 0.32;
        if (t > 1.9) { sent.splice(sent.indexOf(s), 1); continue; }
        for (let tail = 0; tail < 14; tail++) { const q = Math.min(1, t) - tail * 0.016; if (q > 0 && t < 1.15) stamp(3, (1 - q) * (1 - q) * ox + 2 * (1 - q) * q * qx + q * q * x, (1 - q) * (1 - q) * oy + 2 * (1 - q) * q * qy + q * q * y, 13 - tail * 0.75, 1 - tail * 0.07); }
        if (t > 1) { g.globalAlpha = Math.max(0, 1.9 - t); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, (t - 1) * 46, 0, 7); g.stroke(); }
      }
      if (flatness > 0.6) {
        const breathe = calm ? 0.5 : 0.5 + 0.5 * Math.sin(time * 1.4), a = (flatness - 0.6) / 0.4;
        stamp(1, ox, oy, 34 + breathe * 14, 0.55 * a * far); stamp(0, ox, oy, 15 + breathe * 3, a);
        if (close > 0.05) for (const [name, at] of Object.entries(TOWNS)) {
          if (!crowd.current[name]) continue;
          const [x, y] = spot(...at), mine = name === chosen, up = beam(name), col = mine ? '255,150,205' : '150,210,255';
          for (const [w, a] of mine ? [[26, 0.13], [11, 0.24], [3, 0.95]] : [[12, 0.1], [2.4, 0.75]]) {
            const ray = g.createLinearGradient(0, y, 0, y - up);
            ray.addColorStop(0, `rgba(${col},${a})`); ray.addColorStop(0.75, `rgba(${col},${a * 0.6})`); ray.addColorStop(1, `rgba(${col},0)`);
            g.globalAlpha = look.rise; g.fillStyle = ray; g.fillRect(x - w / 2, y - up, w, up);
          }
          stamp(mine ? 3 : 1, x, y, mine ? 24 : 17, 0.85 * close);
          if (!mine) continue;
          g.strokeStyle = '#ff7fc0'; g.lineWidth = 1.6;
          for (let r = 0; r < 3; r++) { const t = calm ? (r + 1) / 4 : (time * 0.36 + r / 3) % 1; g.globalAlpha = (1 - t) * 0.8 * look.rise; g.beginPath(); g.ellipse(x, y, 7 + t * 46, (7 + t * 46) * Math.cos(look.tilt * look.rise), 0, 0, 7); g.stroke(); }
          if (!calm) for (let d = 0; d < 5; d++) { const t = (time * 0.3 + d / 5) % 1; stamp(0, x + Math.sin(d * 2.4 + time) * 5, y - up * t, 3.6, (1 - t) * look.rise); }
        }
        // A live event sends rings of light from where it is.
        for (const w of wave) { const [x, y] = spot(...w); for (let r = 0; r < 3; r++) { const t = calm ? (r + 1) / 4 : (time * 0.42 + r / 3) % 1; g.globalAlpha = (1 - t) * 0.9; g.strokeStyle = r % 2 ? LIGHT[3] : LIGHT[2]; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 8 + t * (phone ? 44 : 70), 0, 7); g.stroke(); } }
      }
      g.globalAlpha = 1;
      // Where the town's card begins; a name that would run under it, or into the words, is left out.
      const till = words ? v.W - Math.max(48, (v.W - 1240) / 2 + 48) - 344 : v.W;
      for (const n of nodes) {
        const isTown = n.dataset.kind === 'town', [x, ground] = spot(Number(n.dataset.lon), Number(n.dataset.lat)), y = ground - (n.dataset.side === 't' ? beam(n.dataset.name ?? '') : 0);
        const show = flatness > 0.9 && (isTown ? close > 0.6 : far > 0.6) && x > Math.max(6, words + 20) + (words && isTown && n.dataset.side === 'l' ? 74 : 0) && (!isTown || !words || x < till - (n.dataset.side === 'l' ? 20 : n.dataset.side ? 40 : 60)) && y > 6 && x < v.W - 6 && y < v.H - 6;
        n.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        if (n.hidden === show) n.hidden = !show;
      }
      if (close > 0.6 !== wasInside) { wasInside = !wasInside; setInside(wasInside); }
    };

    const tick = (now: number) => {
      raf = 0;
      if (dead || !on) return;
      if (v.W < 768 && now - drawnAt < 30) { go(); return; }
      const dt = Math.min(50, now - (drawnAt || now)); drawnAt = now;
      // The turn begins when the map is really in view, not when its first line is.
      if (!began && ready) { began = now; opens = now + SPIN; }
      const e = 1 - Math.exp(-dt / 210);
      if (v.bend > 0) {
        const t = began ? Math.min(1, Math.max(0, (now - opens) / OPENING)) : 0;
        v.bend = 1 - (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
        v.turn = 0.35 + ((began ? now - began : 0) - SPIN - OPENING / 2) * PACE;
      }
      zoom *= Math.exp(Math.log(to.zoom / zoom) * e);
      v.cx += (to.cx - v.cx) * e; v.cy += (to.cy - v.cy) * e;
      paint(now);
      go();
    };
    const go = () => { if (!raf && !dead && on && !calm) raf = requestAnimationFrame(tick); };
    /** With less motion the map jumps to where it was asked to go and stays still. */
    const jump = () => { if (!calm) return; zoom = to.zoom; v.cx = to.cx; v.cy = to.cy; paint(performance.now()); };

    size();
    to.cx = v.cx = hx; to.cy = v.cy = hy;
    /** Somebody who presses a button does not have to wait for the globe. */
    const openNow = () => { ready = true; if (opens) opens = Math.min(opens, performance.now()); };
    engine.current = {
      show(lon, lat, scale, x, y) { openNow(); const [px, py] = flat(lon, lat); to.zoom = scale / k0; limit(); const k = k0 * to.zoom; to.cx = px - (x - v.mx) / k; to.cy = py - (y - v.my) / k; jump(); },
      step(way, c, spot) {
        openNow();
        // The world, Africa with its neighbours, Africa, Rwanda. Between the last two there is only empty land to look at, so nothing stops there.
        const cur = k0 * to.zoom, stops = [k0, k0 * 1.85, k0 * 3.4, c.scale], top = c.scale * 2.4;
        // Past the country the steps are smaller and close in on the chosen town.
        const past = way > 0 ? cur > c.scale * 0.98 : cur > c.scale * 1.02;
        const k = past ? Math.min(top, cur * (way > 0 ? 1.55 : 1 / 1.55)) : way > 0 ? stops.find((x) => x > cur * 1.05) ?? c.scale : stops.findLast((x) => x < cur * 0.95) ?? k0;
        if (k < k0 * 1.2) { this.home(); return { in: false, out: true }; }
        if (Math.abs(Math.log(k / c.scale)) < 0.2) { this.show(c.lon, c.lat, c.scale, c.x, c.y); return { in: false, out: false }; }
        const [px, py] = past ? flat(...spot) : flat(KIGALI.lon, KIGALI.lat), [fx, fy] = flat(c.lon, c.lat);
        const along = Math.log(k / k0) / Math.log(c.scale / k0), mix = (a: number, b: number) => a + (b - a) * along;
        const x = past ? (px - to.cx) * cur + v.mx : mix((px - hx) * k0 + v.mx, (px - fx) * c.scale + c.x);
        const y = past ? (py - to.cy) * cur + v.my : mix((py - hy) * k0 + v.my, (py - fy) * c.scale + c.y);
        to.zoom = k / k0; to.cx = px - (x - v.mx) / k; to.cy = py - (y - v.my) / k;
        jump();
        return { in: k > top * 0.98, out: false };
      },
      home() { to.cx = hx; to.cy = hy; to.zoom = 1; jump(); },
      send(i) { if (!calm) sent.push({ i, at: performance.now() }); },
      waves(at) { wave = at; jump(); },
      pick(town) { if (town !== chosen) chosenAt = performance.now(); chosen = town; jump(); },
    };
    // When the graphics chip starts over, everything on it is gone. The land is then put back, instead of leaving an empty sea.
    let land: Float32Array | null = null;
    // Until then, or where there is no 3D at all, the land is drawn on the ordinary canvas with the lines.
    const byHand = () => { if (land && !dead) { byDot ??= createDots(land); jump(); go(); } };
    const relight = () => { if (land && !dead) { points = createPoints(dc, land); if (!points) byHand(); jump(); go(); } };
    const dark = (e: Event) => { e.preventDefault(); points = null; byHand(); };
    dc.addEventListener('webglcontextlost', dark); dc.addEventListener('webglcontextrestored', relight);
    const io = new IntersectionObserver((all) => { const x = all[all.length - 1]; on = x.isIntersecting; if (x.intersectionRatio >= 0.4) ready = true; drawnAt = 0; go(); }, { threshold: [0, 0.4] });
    const ro = new ResizeObserver(() => { size(); if (calm) jump(); });
    const lean = (e: PointerEvent) => { const b = el.getBoundingClientRect(); px = ((e.clientX - b.left) / b.width) * 2 - 1; py = ((e.clientY - b.top) / b.height) * 2 - 1; };
    const rest = () => { px = py = 0; };
    const area = el.parentElement!;
    if (!calm) { area.addEventListener('pointermove', lean, { passive: true }); area.addEventListener('pointerleave', rest); }
    io.observe(el); ro.observe(el);
    fetch('/landing/world.json').then((r) => r.json()).then((d) => { if (!dead) { land = unpack({ ...d, rw: [] }); hills = createHills(d.rw); relight(); } }).catch(() => {});
    jump();
    return () => { dead = true; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); area.removeEventListener('pointermove', lean); area.removeEventListener('pointerleave', rest); dc.removeEventListener('webglcontextlost', dark); dc.removeEventListener('webglcontextrestored', relight); points?.end(); engine.current = null; };
  }, [near, calm]);

  // Where the live events are, when they say so in words we can place.
  const liveAt = live.phase === 'live' ? live.items.map((i) => Object.keys(TOWNS).find((t) => i.location?.toLowerCase().includes(t.toLowerCase()))).filter(Boolean).join() : '';
  useEffect(() => { engine.current?.waves(liveAt ? liveAt.split(',').map((t) => TOWNS[t]) : []); }, [liveAt, near]);

  useEffect(() => { engine.current?.pick(town); }, [town, near]);

  const visit = (name: string | null) => {
    setTown(name); setCity(null);
  };
  /** All of Rwanda, set between the words and the town's card, or above the card on a phone. */
  const country = (): Frame | null => {
    const el = box.current;
    if (!el) return null;
    const W = el.clientWidth, H = el.clientHeight, at = { lon: 29.88, lat: -1.94 };
    if (window.innerWidth < STACKED) return { ...at, scale: W < 768 ? 4700 : 7000, x: W / 2, y: (H - 150) / 2 + 2 };
    const side = Math.max(48, (W - 1240) / 2 + 48), from = side + 350, till = W - side - 344;
    return { ...at, scale: Math.min(10000, (till - from) / 0.044), x: (from + till) / 2, y: H / 2 };
  };
  const rwanda = () => {
    const c = country();
    setCity(null); setTown((t) => t ?? 'Kigali'); setEnds({ in: false, out: false });
    if (c) engine.current?.show(c.lon, c.lat, c.scale, c.x, c.y);
  };
  const step = (way: 1 | -1) => {
    const c = country();
    if (!c || !engine.current || (way > 0 ? ends.in : ends.out)) return;
    setCity(null); setTown((t) => t ?? 'Kigali');
    setEnds(engine.current.step(way, c, TOWNS[town ?? 'Kigali'] ?? TOWNS.Kigali));
  };
  const world = () => { setTown(null); setEnds({ in: false, out: true }); setCity(null); engine.current?.home(); };

  return (
    <section id="where" className="wm" aria-labelledby="ln-where-title">
      <div ref={box} className="wm-map" role="group" aria-label={c.where.map}>
        <canvas ref={dots} aria-hidden="true" /><canvas ref={lines} aria-hidden="true" />
        {CITIES.map((p, i) => (
          <button key={p.id} type="button" className="wm-node" data-lon={p.lon} data-lat={p.lat} data-on={city === p.id || undefined} hidden aria-label={c.where.sendTo(p.id)}
            onClick={() => { setCity(p.id); engine.current?.send(i); }}><span>{p.id}</span></button>
        ))}
        <button type="button" className="wm-node wm-kigali" data-lon={KIGALI.lon} data-lat={KIGALI.lat} hidden aria-label={c.where.rwanda} onClick={rwanda}><span>Kigali</span></button>
        {known.map((t) => (
          <button key={t.name} type="button" className="wm-node wm-t" data-kind="town" data-name={t.name} data-side={SIDE[t.name]} data-lon={TOWNS[t.name][0]} data-lat={TOWNS[t.name][1]} data-on={town === t.name || undefined} hidden
            aria-label={`${t.name}, ${c.where.count(t.count)}`} onClick={() => visit(t.name)}><span>{t.name} <b>{t.count}</b></span></button>
        ))}
        <div className="wm-tools">
          <button type="button" aria-label={c.where.closer} aria-disabled={ends.in} onClick={() => step(1)}>+</button>
          <button type="button" aria-label={c.where.further} aria-disabled={ends.out} onClick={() => step(-1)}>−</button>
        </div>
      </div>
      <div className="wm-over ln-in">
        <div className="wm-say">
          <Title key={inside ? 'towns' : 'world'} id="ln-where-title" text={inside ? c.where.towns : c.where.title} />
          <p>{inside ? c.where.townsLine : c.where.line}</p>
          <div className="wm-go">
            <button type="button" aria-pressed={!inside} onClick={world}>{c.where.world}</button>
            <button type="button" aria-pressed={inside} onClick={rwanda}>{c.where.rwanda}</button>
          </div>
          {!inside && <p className="wm-note" aria-live="polite">{city ? c.where.reached(city) : c.where.note}</p>}
        </div>
        {inside && here && (
          <div className="wm-town" aria-live="polite">
            <p><b>{here.name}</b>{c.where.count(here.count)}</p>
            <ul key={here.name} data-few={here.people.length < 2 || undefined}>
              {here.people.slice(0, 4).map((p, i) => (
                <li key={p.id} style={{ '--i': i } as React.CSSProperties}><a href={`/user/photographers/view-profile?id=${encodeURIComponent(p.id)}`}>
                  <span className="wm-work">{(work(p)[0] || p.avatar) ? <Image src={(work(p)[0] || p.avatar)!} alt="" fill sizes="300px" /> : <i>{p.name.slice(0, 1)}</i>}</span>
                  <span className="wm-who">{p.avatar && <Image src={p.avatar} alt="" width={44} height={44} />}<b>{p.name}</b></span>
                </a></li>
              ))}
            </ul>
            <div className="wm-chips" role="group" aria-label={c.where.pick}>{known.map((t) => <button key={t.name} type="button" aria-pressed={t.name === town} onClick={() => visit(t.name)}>{t.name}</button>)}</div>
          </div>
        )}
      </div>
    </section>
  );
}
