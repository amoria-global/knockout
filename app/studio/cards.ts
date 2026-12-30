import type { Card, Place } from './looks';
import { view } from './face';

/** What the video tells about itself. All of it is optional; an empty line is left out. */
export interface Tell { title: string; day: string; name: string; words: string; love: string }
const PEN = '"Alex Brush", "Segoe Script", cursive', TEXT = '"Pragati Narrow", "Arial Narrow", sans-serif';
type G = CanvasRenderingContext2D;

/** Writes a line no wider than there is room for. */
export function line(g: G, text: string, x: number, y: number, size: number, room: number, font = TEXT, weight = 700, align: CanvasTextAlign = 'center') {
  g.font = `${weight} ${size}px ${font}`; g.textAlign = align; const w = g.measureText(text).width; if (w > room) g.font = `${weight} ${(size * room) / w}px ${font}`; g.fillText(text, x, y);
}
export function lines(g: G, text: string, room: number): string[] {
  const out: string[] = []; let now = '';
  for (const w of text.split(/\s+/)) { const t = now ? `${now} ${w}` : w; if (g.measureText(t).width > room && now) { out.push(now); now = w; } else now = t; }
  return now ? [...out, now] : out;
}
/** As if a pen wrote it: shown from left to right with a soft end. */
export function pen(g: G, text: string, x: number, y: number, size: number, room: number, done: number, colour = '#ffffff') {
  if (done <= 0 || !text) return;
  g.save(); g.font = `400 ${size}px ${PEN}`; g.textAlign = 'center'; let w = g.measureText(text).width; if (w > room) { size *= room / w; g.font = `400 ${size}px ${PEN}`; w = g.measureText(text).width; }
  const l = x - w / 2 - size * .3, r = x + w / 2 + size * .3, f = g.createLinearGradient(l, 0, r, 0), k = Math.min(1, done) * 1.12, c = (a: number) => `${colour}${Math.round(a * 255).toString(16).padStart(2, '0')}`;
  f.addColorStop(0, c(1)); f.addColorStop(Math.max(0, Math.min(1, k - .12)), c(1)); f.addColorStop(Math.min(1, k), c(k >= 1.1 ? 1 : 0)); g.fillStyle = f; g.fillText(text, x, y); g.restore();
}

/** A frame over the picture. `u` is one thousandth of the short side, so a card is right in both shapes. */
export function card(g: G, kind: Card, w: number, h: number, t: Tell, now: number, said: number) {
  if (kind === 'none') return;
  const u = Math.min(w, h) / 1000, tall = h > w; g.save(); g.textBaseline = 'alphabetic';
  if (kind === 'letter') {
    const e = 34 * u, low = 210 * u; g.fillStyle = '#fbf7f0'; g.beginPath(); g.rect(0, 0, w, h); g.roundRect(e, e, w - e * 2, h - e - low, 12 * u); g.fill('evenodd');
    // the striped edge of an airmail letter
    g.save(); g.beginPath(); g.rect(0, 0, w, h); g.rect(13 * u, 13 * u, w - 26 * u, h - 26 * u); g.clip('evenodd'); const s = 40 * u; for (let x = -h; x < w + h; x += s * 3) { for (const [d, c] of [[0, '#e00b84'], [1.5, '#0b4db0']] as const) { g.fillStyle = c; g.beginPath(); g.moveTo(x + d * s, 0); g.lineTo(x + (d + .75) * s, 0); g.lineTo(x + (d + .75) * s + h, h); g.lineTo(x + d * s + h, h); g.fill(); } } g.restore();
    if (t.name) pen(g, `${t.love}, ${t.name}`, w / 2, h - low * .44, 96 * u, w - 150 * u, 1, '#083a85');
    g.fillStyle = '#5a6677'; line(g, [t.title, t.day].filter(Boolean).join('   '), w / 2, h - 44 * u, 42 * u, w - 130 * u, TEXT, 400);
  } else if (kind === 'film') {
    const b = (tall ? 66 : 74) * u, step = 68 * u, off = (now * 26 * u) % step; g.fillStyle = '#0a0a0c'; if (tall) { g.fillRect(0, 0, b, h); g.fillRect(w - b, 0, b, h); } else { g.fillRect(0, 0, w, b); g.fillRect(0, h - b, w, b); }
    g.fillStyle = '#e9e4d8'; for (let i = -1; i < (tall ? h : w) / step + 1; i++) for (const s of [0, 1]) { const p = i * step + off; g.beginPath(); if (tall) g.roundRect(s ? w - b + 19 * u : 19 * u, p, 28 * u, 38 * u, 7 * u); else g.roundRect(p, s ? h - b + 22 * u : 22 * u, 38 * u, 28 * u, 7 * u); g.fill(); }
    g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 16 * u; g.fillStyle = '#ffd34d'; line(g, [t.title, t.day].filter(Boolean).join('  ·  '), w / 2, h - (tall ? 62 : 108) * u, 54 * u, w - 220 * u);
  } else if (kind === 'lights') {
    const e = 30 * u, f = g.createLinearGradient(0, 0, w, h); f.addColorStop(0, '#5b0f3d'); f.addColorStop(.5, '#a30c5e'); f.addColorStop(1, '#0b2f72'); g.fillStyle = f; g.beginPath(); g.rect(0, 0, w, h); g.roundRect(e * 2, e * 2, w - e * 4, h - e * 4 - 120 * u, 18 * u); g.fill('evenodd');
    const round: [number, number][] = [], gap = 74 * u, nx = Math.round((w - e * 2) / gap), ny = Math.round((h - e * 2) / gap); for (let i = 0; i <= nx; i++) { const x = e + ((w - e * 2) * i) / nx; round.push([x, e], [x, h - e]); } for (let i = 1; i < ny; i++) { const y = e + ((h - e * 2) * i) / ny; round.push([e, y], [w - e, y]); }
    g.globalCompositeOperation = 'lighter'; round.forEach(([x, y]) => { const on = .45 + .55 * Math.max(0, Math.sin((x + y) / gap * 1.05 - now * 5)), r = 26 * u, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(255,244,214,${on})`); q.addColorStop(.3, `rgba(255,196,84,${on * .85})`); q.addColorStop(1, 'rgba(255,140,30,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); });
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#fff'; line(g, t.title, w / 2, h - 84 * u, 62 * u, w - 190 * u);
  } else if (kind === 'garden') {
    const s = 620 * u; for (const [x, y, r, k] of [[w * .04, h * .985, -.62, 1], [w * .96, h * .985, .62, 1], [w * .5, h * 1.012, 0, .86], [w * .97, h * .03, 2.3, .8], [w * .03, h * .03, -2.3, .8]] as const) { g.save(); g.translate(x, y); g.rotate(r + Math.sin(now * .8 + x) * .02); view(g, 'roses', 8 + Math.sin(now * .3 + y) * 2.4, s * k); g.restore(); }
    g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 26 * u; pen(g, t.title, w / 2, h - 190 * u, 104 * u, w - 160 * u, 1);
  } else {
    const b = tall ? 150 * u : 104 * u; g.fillStyle = '#000'; g.fillRect(0, 0, w, b); g.fillRect(0, h - b, w, b);
    // the written message as the subtitle of a film, a sentence at a time while they speak
    const say = t.words.split(/(?<=[.!?])\s+/).filter(Boolean); g.fillStyle = '#fff'; g.font = `400 ${46 * u}px ${TEXT}`; g.textAlign = 'center'; const all = say.flatMap((s) => { const l = lines(g, s, w - 130 * u), two: string[][] = []; for (let i = 0; i < l.length; i += 2) two.push(l.slice(i, i + 2)); return two; });
    if (all.length) { const i = Math.floor(said / 3.6); if (i < all.length) { g.shadowColor = '#000'; g.shadowBlur = 14 * u; all[i].forEach((l, n) => g.fillText(l, w / 2, h - b - (all[i].length - n - .55) * 52 * u)); g.shadowBlur = 0; } }
    g.fillStyle = '#c9ced8'; line(g, [t.title, t.day].filter(Boolean).join('   '), w / 2, h - b * .4, 44 * u, w - 120 * u, TEXT, 400);
  }
  g.restore();
}

/** The last moment of the video: the picture stands still, and the sender signs it. */
export const ENDING = 2.8;
export function ending(g: G, still: HTMLCanvasElement, w: number, h: number, t: Tell, at: number) {
  const u = Math.min(w, h) / 1000, k = Math.min(1, at / .7), ease = 1 - (1 - k) ** 3, z = 1.02 + at * .018;
  g.save(); g.translate(w / 2, h / 2); g.scale(z, z); g.drawImage(still, -w / 2, -h / 2, w, h); g.restore();
  g.save(); const f = g.createRadialGradient(w / 2, h * .46, 0, w / 2, h * .46, Math.max(w, h) * .72); f.addColorStop(0, `rgba(5, 14, 40, ${.42 * ease})`); f.addColorStop(1, `rgba(4, 8, 22, ${.94 * ease})`); g.fillStyle = f; g.fillRect(0, 0, w, h);
  g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 24 * u; pen(g, t.name ? `${t.love},` : t.love, w / 2, h * .46 - 62 * u, 118 * u, w * .8, (at - .3) / .7); pen(g, t.name, w / 2, h * .46 + 84 * u, 168 * u, w * .84, (at - .8) / 1);
  g.shadowBlur = 0; g.globalAlpha = Math.max(0, Math.min(1, (at - 1.3) / .6)); g.fillStyle = '#fff'; if (t.title) line(g, t.title, w / 2, h * .46 + 214 * u, 46 * u, w * .8); g.fillStyle = '#c3cfe4'; line(g, t.day, w / 2, h * .46 + 266 * u, 38 * u, w * .8, TEXT, 400); line(g, 'connekyt.com', w / 2, h - 62 * u, 32 * u, w * .6, TEXT, 400); g.restore();
}

/** The rooms that are drawn and not photographed. Small on purpose: they are always out of focus. */
export function room(g: G, kind: Place, w: number, h: number, now: number) {
  const f = g.createLinearGradient(0, 0, 0, h), stop = (c: string[]) => c.forEach((v, i) => f.addColorStop(i / (c.length - 1), v)), dot = (x: number, y: number, r: number, c: string, edge = .75) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${c},.5)`); q.addColorStop(edge, `rgba(${c},.62)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const rnd = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
  if (kind === 'gala') {
    stop(['#170a1c', '#4a1230', '#8a3a24', '#2a0f14']); g.fillStyle = f; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 58; i++) { const y = rnd(i, 2) ** 1.4, r = w * (.018 + rnd(i, 3) * .07) * (1.25 - y * .5); g.globalAlpha = .28 + .3 * Math.sin(now * (.6 + rnd(i, 4)) + i); dot(rnd(i, 1) * w + Math.sin(now * .12 + i) * 6, y * h * .8, Math.max(2, r), i % 5 === 0 ? '255,110,170' : i % 3 ? '255,186,92' : '255,232,180', .86); }
  } else if (kind === 'stars') {
    stop(['#050a24', '#101f5c', '#4a2f86', '#c0508a']); g.fillStyle = f; g.fillRect(0, 0, w, h); for (let i = 0; i < 130; i++) { g.globalAlpha = .35 + .6 * Math.abs(Math.sin(now * (.4 + rnd(i, 5)) + i)); g.fillStyle = '#fff'; const r = rnd(i, 6) ** 4 * 2.1 + .45; g.beginPath(); g.arc(rnd(i, 7) * w, rnd(i, 8) ** 1.3 * h * .72, r, 0, 7); g.fill(); }
    g.globalAlpha = 1; const fall = (now % 6) / 1.1; if (fall < 1) { const x = w * (.9 - fall * .7), y = h * (.05 + fall * .22), q = g.createLinearGradient(x, y, x + w * .2, y - h * .035); q.addColorStop(0, '#fff'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.strokeStyle = q; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * .2, y - h * .035); g.stroke(); }
    // the hills of home
    for (const [y, a, c] of [[.76, .05, '#33225f'], [.83, .04, '#1c1645'], [.9, .035, '#0b0c28']] as const) { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, h * (y + a * Math.sin(x / w * 5 + y * 40) + a * .5 * Math.sin(x / w * 11 + y * 9))); g.lineTo(w, h); g.fill(); }
  } else {
    stop(['#0b2f72', '#1747a6', '#0a1f4e']); g.fillStyle = f; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter'; const a = now * .4; dot(w * (.2 + .06 * Math.sin(a)), h * .3, w * .75, '242,12,143', .01); dot(w * (.85 + .05 * Math.cos(a)), h * .55, w * .8, '40,120,255', .01); dot(w * .5, h * .95, w * .6, '255,140,90', .01);
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}
