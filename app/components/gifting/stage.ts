import { codeOf, type GiftCode } from './gifts';

/**
 * The shows of the gifts. Every gift has an act of its own: where its picture stands at a moment (pose) and what flies around it (tick).
 * One canvas, one loop, nothing runs while no gift is playing. Lengths are in seconds, places are measured from the middle of the show.
 */
type Shape = 'petal' | 'heart' | 'paper' | 'dot' | 'star' | 'photo' | 'spark';
interface Bit { x: number; y: number; vx: number; vy: number; g: number; drag: number; age: number; life: number; size: number; rot: number; spin: number; shape: Shape; color: string; sway: number }
interface Ring { x: number; y: number; age: number; life: number; max: number; color: string; wide: number }
interface Pose { x?: number; y?: number; s?: number; r?: number; ry?: number; o?: number }
interface Act { len: number; pose: (t: number, s: Scene) => Pose; tick: (t: number, s: Scene) => void; /** Beams of light behind it. */ rays?: string }

const { PI, sin, cos, random, min, max, abs, floor } = Math;
const part = (t: number, from: number, to: number) => min(1, max(0, (t - from) / (to - from)));
const out = (x: number) => 1 - (1 - x) ** 3;
const back = (x: number) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2;
const bounce = (x: number): number => (x < 0.36 ? 7.6 * x * x : x < 0.73 ? 7.6 * (x - 0.55) ** 2 + 0.75 : x < 0.91 ? 7.6 * (x - 0.82) ** 2 + 0.94 : 1);
const any = <T,>(a: T[]) => a[floor(random() * a.length)], span = (a: number, b: number) => a + random() * (b - a);
const PARTY = ['#ff4fa3', '#ffd23f', '#4dc9ff', '#7b61ff', '#4be08a', '#ffffff'], GOLD = ['#ffd23f', '#ffb300', '#fff3b0', '#ffffff'];

class Scene {
  bits: Bit[] = []; rings: Ring[] = []; trail: { x: number; y: number }[] = []; shake = 0; flash = 0; before = 0; now = 0;
  constructor(public w: number, public h: number, public cx: number, public cy: number, /** The size of the picture. */ public z: number, private cap: number) {}
  add(shape: Shape, x: number, y: number, vx: number, vy: number, color: string, more: Partial<Bit> = {}) { if (this.bits.length < this.cap) this.bits.push({ x, y, vx, vy, g: 0, drag: 0, age: 0, life: 1.6, size: 10, rot: random() * 6, spin: span(-4, 4), shape, color, sway: 0, ...more }); }
  /** Once, when the clock passes this moment. */ at(m: number, fn: () => void) { if (this.before < m && this.now >= m) fn(); }
  /** Again and again between two moments. */ every(gap: number, from: number, to: number, fn: () => void) { if (this.now < from || this.now > to) return; const n = floor((this.now - from) / gap) - floor(max(0, this.before - from) / gap); for (let i = 0; i < min(n, 6); i++) fn(); }
  burst(n: number, shape: Shape, x: number, y: number, speed: number, colors: string[], more: Partial<Bit> = {}) { for (let i = 0; i < n; i++) { const a = random() * PI * 2, v = speed * span(0.35, 1); this.add(shape, x, y, cos(a) * v, sin(a) * v, any(colors), more); } }
  ring(color: string, big: number, wide = 5, x = this.cx, y = this.cy) { this.rings.push({ x, y, age: 0, life: 0.85, max: big, color, wide }); }
  rain(shape: Shape, colors: string[], size: number) { this.add(shape, random() * this.w, -20, span(-14, 14), span(60, 130), any(colors), { size: size * span(0.7, 1.3), life: 4, sway: span(16, 42) }); }
}
/** Comes with a spring, goes small. */
const inOut = (t: number, len: number) => ({ s: back(part(t, 0, 0.5)) * (1 - 0.6 * part(t, len - 0.4, len)), o: min(1, t * 6) * (1 - part(t, len - 0.35, len)) });

const ACTS: Record<GiftCode, Act> = {
  FLOWER: { len: 2.8, pose: (t) => ({ ...inOut(t, 2.8), r: (1 - out(part(t, 0, 1))) * -240 + sin(t * 2) * 7 }), tick: (_, s) => { s.every(0.07, 0.1, 2.1, () => s.rain('petal', ['#ffc2d9', '#ff8fb8', '#ffe3ee'], 11)); s.at(0.35, () => s.burst(14, 'petal', s.cx, s.cy, 190, ['#ff8fb8', '#ffd4e4'], { drag: 1.6, g: 60 })); } },
  HEART: { len: 2.8, pose: (t) => { const b = (t * 1.35) % 1, p = b < 0.12 ? b / 0.12 : b < 0.24 ? 1 - (b - 0.12) / 0.12 : b < 0.34 ? (b - 0.24) / 0.1 * 0.6 : max(0, 0.6 - (b - 0.34) * 3), e = inOut(t, 2.8); return { ...e, s: e.s * (0.92 + p * 0.22) }; }, tick: (_, s) => { for (let i = 0; i < 3; i++) s.at(0.2 + i * 0.74, () => { s.ring('#ff6b8a', s.z * 1.2); for (let k = 0; k < 9; k++) s.add('heart', s.cx + span(-s.z, s.z) * 0.4, s.cy, span(-90, 90), span(-230, -90), any(['#ff4d6d', '#ff8fa3', '#ffffff']), { size: span(9, 21), life: 1.7, drag: 0.7, sway: 20, rot: span(-0.4, 0.4), spin: 0 }); }); } },
  APPLAUSE: { len: 2.6, pose: (t) => { const c = abs(sin(t * 11)), e = inOut(t, 2.6); return { ...e, s: e.s * (0.94 + c * 0.13), r: sin(t * 11) * 9 }; }, tick: (_, s) => { for (let i = 0; i < 7; i++) s.at(0.28 + i * 0.285, () => s.burst(9, 'spark', s.cx, s.cy - s.z * 0.25, 330, ['#ffd23f', '#fff3b0', '#4dc9ff'], { life: 0.5, size: 13, drag: 1.4 })); } },
  ROSE: { len: 3.2, pose: (t, s) => ({ y: (1 - out(part(t, 0, 0.8))) * s.z * 1.2, s: 0.5 + 0.5 * out(part(t, 0, 0.8)), r: sin(t * 2.1) * 8, o: min(1, t * 5) * (1 - part(t, 2.8, 3.2)) }), tick: (_, s) => { s.every(0.06, 0.5, 2.6, () => s.rain('petal', ['#d11a35', '#ff5a5f', '#8f0f24', '#ff9aa2'], 13)); s.at(0.75, () => s.burst(16, 'star', s.cx, s.cy - s.z * 0.2, 170, ['#ffd4d8', '#ffffff'], { size: 9, drag: 1.5, life: 1 })); } },
  CONFETTI: { len: 3.2, pose: (t) => { const e = inOut(t, 3.2), k = [0.4, 1.1, 1.8].reduce((a, m) => a + (t > m ? max(0, 1 - (t - m) * 4) : 0), 0); return { ...e, r: -8 - k * 22, x: -k * 16, y: k * 14 }; }, tick: (_, s) => { for (const m of [0.4, 1.1, 1.8]) s.at(m, () => { for (let i = 0; i < 46; i++) { const a = span(-1.35, -0.35), v = span(260, 720) * min(1.25, s.h / 420 + 0.35); s.add('paper', s.cx + s.z * 0.28, s.cy - s.z * 0.28, cos(a) * v * (m === 1.1 ? -0.8 : 1), sin(a) * v, any(PARTY), { g: 520, drag: 1.1, life: 2.6, size: span(8, 15), spin: span(-11, 11) }); } }); } },
  RING: { len: 3.2, pose: (t) => ({ ...inOut(t, 3.2), ry: t * 210, y: sin(t * 3) * 7 }), rays: '#bfe6ff', tick: (_, s) => { s.every(0.06, 0.4, 2.8, () => { const a = random() * PI * 2, d = s.z * span(0.35, 0.8); s.add('star', s.cx + cos(a) * d, s.cy + sin(a) * d, 0, -12, any(['#ffffff', '#bfe6ff', '#d9ccff']), { size: span(7, 20), life: 0.7, spin: 1 }); }); for (const m of [0.6, 1.7]) s.at(m, () => s.add('star', s.cx, s.cy - s.z * 0.34, 0, 0, '#ffffff', { size: s.z * 0.5, life: 0.6, spin: 1.5 })); } },
  CAKE: { len: 3.2, pose: (t, s) => { const d = part(t, 0, 0.85), q = max(0, 1 - abs(t - 0.36) * 9) * 0.16; return { y: -(1 - bounce(d)) * (s.cy + s.z), s: 1 - q, o: 1 - part(t, 2.85, 3.2) }; }, tick: (_, s) => { s.at(0.34, () => { s.burst(34, 'paper', s.cx, s.cy + s.z * 0.4, 420, PARTY, { g: 460, drag: 1.2, life: 2, size: 10 }); s.shake = 5; }); s.every(0.05, 0.8, 2.8, () => s.add('dot', s.cx + any([-0.28, 0, 0.24]) * s.z, s.cy - s.z * 0.5, span(-24, 24), span(-150, -70), any(GOLD), { size: span(2, 5), life: 0.9, g: 40 })); } },
  CAMERA: { len: 3.4, pose: (t) => { const e = inOut(t, 3.4), k = [0.7, 1.5, 2.3].reduce((a, m) => a + (t > m ? max(0, 1 - (t - m) * 6) : 0), 0); return { ...e, s: e.s * (1 + k * 0.14), r: sin(t * 2.4) * 4 }; }, tick: (_, s) => { for (const m of [0.7, 1.5, 2.3]) s.at(m, () => { s.flash = 1; s.add('star', s.cx, s.cy, 0, 0, '#ffffff', { size: s.z * 0.9, life: 0.35, spin: 0 }); for (let i = 0; i < 3; i++) s.add('photo', s.cx, s.cy, span(-260, 260), span(-330, -150), any(['#ffb3d1', '#ffd98a', '#9fd8ff', '#b9f0c8']), { g: 420, drag: 0.6, size: s.z * 0.24, life: 2.4, spin: span(-2.4, 2.4), rot: span(-0.5, 0.5) }); }); } },
  DIAMOND: { len: 3.6, pose: (t) => ({ ...inOut(t, 3.6), ry: sin(t * 2.4) * 55, y: sin(t * 2) * 8 }), rays: '#7fdcff', tick: (_, s) => { s.every(0.05, 0.3, 3.1, () => { const a = random() * PI * 2, d = s.z * span(0.4, 1); s.add('star', s.cx + cos(a) * d, s.cy + sin(a) * d * 0.8, 0, -16, any(['#ffffff', '#a8ecff', '#5fd4ff']), { size: span(7, 24), life: 0.8, spin: 1 }); }); s.at(0.45, () => { s.ring('#a8ecff', s.z * 1.9, 4); s.burst(26, 'spark', s.cx, s.cy, 430, ['#a8ecff', '#ffffff'], { life: 0.7, size: 16, drag: 1.2 }); }); } },
  CROWN: { len: 3.8, pose: (t, s) => ({ y: -(1 - bounce(part(t, 0, 1))) * (s.cy + s.z), r: (1 - part(t, 0, 1)) * 16 + sin(t * 2) * 2, o: 1 - part(t, 3.45, 3.8) }), rays: '#ffd23f', tick: (_, s) => { s.at(0.37, () => { s.shake = 8; s.ring('#ffd23f', s.z * 1.8, 6, s.cx, s.cy + s.z * 0.3); s.burst(40, 'dot', s.cx, s.cy + s.z * 0.35, 420, GOLD, { g: 300, drag: 1.2, size: 5, life: 1.4 }); }); s.every(0.025, 0.7, 3.1, () => s.rain(random() < 0.3 ? 'star' : 'dot', GOLD, random() < 0.3 ? 12 : 5)); } },
  ROCKET: { len: 5, pose: (t, s) => { const up = part(t, 1.1, 2.3) ** 2.6, stay = s.h - s.z * 0.62 - s.cy; return { x: t < 1.3 ? span(-3, 3) * part(t, 0.3, 1.1) : 0, y: (1 - out(part(t, 0, 0.6))) * s.z + stay - up * (s.h + s.z * 1.4), r: -45, o: t > 2.4 ? 0 : 1 }; }, tick: (t, s) => {
    const p = ACTS.ROCKET.pose(t, s), y = s.cy + (p.y ?? 0) + s.z * 0.5;
    s.every(0.011, 0.35, 2.3, () => { s.add('dot', s.cx + span(-9, 9), y, span(-60, 60), span(140, 340), any(['#ffd23f', '#ff7a2f', '#ff3d2e', '#fff3b0']), { size: span(5, 15), life: span(0.25, 0.7), drag: 1 }); if (random() < 0.4) s.add('dot', s.cx + span(-16, 16), y + 14, span(-150, 150), span(20, 90), 'rgba(225,232,245,.5)', { size: span(12, 28), life: 1.3, drag: 1.4 }); });
    if (t > 0.4 && t < 2) s.shake = 4 + 7 * part(t, 0.6, 1.5);
    s.at(2.45, () => { s.flash = 0.55; s.burst(110, 'star', s.cx, s.h * 0.24, 640, [...PARTY, '#ffd23f'], { drag: 1.3, g: 130, life: 2.4, size: 15 }); s.ring('#ffffff', max(s.w, s.h) * 0.6, 5, s.cx, s.h * 0.24); }); for (const m of [2.8, 3.2, 3.6]) s.at(m, () => s.burst(44, 'spark', s.w * span(0.2, 0.8), s.h * span(0.14, 0.42), 400, PARTY, { drag: 1.5, g: 120, life: 1.4, size: 15 }));
  } },
  LION: { len: 4.6, rays: '#ffae34', pose: (t) => { const e = inOut(t, 4.6), roar = t > 1 && t < 2.6 ? 1 : 0; return { ...e, s: e.s * (0.72 + 0.44 * back(part(t, 0.85, 1.15)) + roar * sin(t * 46) * 0.025), r: roar * sin(t * 40) * 1.6 }; }, tick: (t, s) => {
    if (t > 1 && t < 2.5) s.shake = 13 * (1 - part(t, 1.7, 2.5)); for (let i = 0; i < 6; i++) s.at(1 + i * 0.24, () => s.ring(i % 2 ? '#fff3b0' : '#ffae34', max(s.w, s.h) * 0.62, 8, s.cx, s.cy + s.z * 0.15));
    s.at(1, () => s.burst(90, 'spark', s.cx, s.cy, 760, [...GOLD, '#ff7a2f'], { drag: 1.3, life: 1.4, size: 21 })); s.every(0.03, 1.2, 4, () => s.rain('dot', GOLD, 5)); s.at(0.3, () => s.burst(20, 'dot', s.cx, s.cy, 240, GOLD, { drag: 1.4, size: 5 }));
  } },
  UNICORN: { len: 5, pose: (t, s) => { const x = part(t, 0.1, 3.7); return { x: (0.5 - x) * (s.w + s.z * 2.2), y: -abs(sin(t * 5.6)) * s.z * 0.42, r: sin(t * 5.6 * 2) * 6, o: t < 3.75 ? 1 : 0 }; }, tick: (t, s) => {
    const p = ACTS.UNICORN.pose(t, s), x = s.cx + (p.x ?? 0), y = s.cy + (p.y ?? 0); if (t < 3.75) s.trail.push({ x: x + s.z * 0.2, y: y + s.z * 0.12 }); s.every(0.022, 0.1, 3.7, () => s.add('star', x + s.z * 0.3, y + span(-s.z, s.z) * 0.4, span(20, 120), span(-60, 60), any(['#ffffff', '#ffd6ff', '#fff3b0', '#a8ecff']), { size: span(7, 20), life: 1.3, drag: 1, spin: 1 })); s.every(0.05, 0.8, 4.2, () => s.rain('star', ['#ffd6ff', '#ffffff', '#a8c8ff'], 11));
  } },
  FIREWORKS: { len: 6, pose: (t, s) => { const u = part(t, 0, 0.8); return { y: (1 - out(u)) * (s.h - s.cy + s.z), s: 1 - 0.5 * part(t, 0.7, 0.95), o: 1 - part(t, 0.75, 0.95) }; }, tick: (_, s) => {
    s.at(0.85, () => { s.flash = 0.7; boom(s, s.cx, s.cy, 96, 1.25); }); let i = 0; for (let m = 1.25; m < 5; m += 0.27) { const side = i++ % 3; s.at(m, () => { boom(s, s.w * (side === 0 ? span(0.12, 0.36) : side === 1 ? span(0.62, 0.88) : span(0.34, 0.66)), s.h * span(0.12, 0.52), 44, span(0.7, 1.1)); }); } s.at(5, () => { s.flash = 0.35; for (let k = 0; k < 3; k++) boom(s, s.w * (0.22 + k * 0.28), s.h * 0.3, 50, 1.1); });
  } },
  GIFT: { len: 2.8, pose: (t) => { const e = inOut(t, 2.8); return { ...e, r: t < 0.9 ? sin(t * 38) * 7 * part(t, 0.2, 0.8) : 0, s: e.s * (1 + max(0, 1 - abs(t - 0.98) * 7) * 0.24) }; }, tick: (_, s) => { s.at(0.95, () => { s.ring('#ffcf4a', s.z * 1.5); s.burst(46, 'paper', s.cx, s.cy - s.z * 0.2, 480, PARTY, { g: 460, drag: 1.2, life: 2, size: 11 }); s.burst(18, 'star', s.cx, s.cy, 300, GOLD, { drag: 1.5, life: 1.1, size: 13 }); }); } },
};
function boom(s: Scene, x: number, y: number, n: number, k: number) { const c = any([['#ff4fa3', '#ffc2e0'], ['#ffd23f', '#fff3b0'], ['#4dc9ff', '#d2f2ff'], ['#7b61ff', '#d9ccff'], ['#4be08a', '#d3ffe5'], ['#ff7a2f', '#ffe0c2']]), v = 420 * k * min(1.15, s.h / 640 + 0.35); for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + random() * 0.1, d = v * (i % 3 ? 1 : 0.55) * span(0.86, 1); s.add('spark', x, y, cos(a) * d, sin(a) * d, any(c), { drag: 1.9, g: 95, life: span(1.1, 1.8), size: 17 }); } s.burst(7, 'star', x, y, 70, ['#ffffff'], { size: 16, life: 0.4 }); }

export const showLength = (code: string | null) => ACTS[codeOf(code)].len;
const RAINBOW = ['#ff5a7a', '#ffae34', '#ffe14d', '#4be08a', '#4dc9ff', '#9b7bff'];

function paint(c: CanvasRenderingContext2D, b: Bit) {
  const left = 1 - b.age / b.life, z = b.size;
  c.globalAlpha = min(1, left * 2.2); c.fillStyle = c.strokeStyle = b.color;
  if (b.shape === 'spark') { const v = Math.hypot(b.vx, b.vy) || 1, l = min(z * 1.7, v * 0.07) + 2; c.lineWidth = max(1.2, z * 0.17 * left + 0.6); c.lineCap = 'round'; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x - b.vx / v * l, b.y - b.vy / v * l); c.stroke(); return; }
  c.save(); c.translate(b.x, b.y); c.rotate(b.rot);
  if (b.shape === 'dot') { c.beginPath(); c.arc(0, 0, z * (0.35 + 0.65 * left), 0, 7); c.fill(); }
  else if (b.shape === 'petal') { c.scale(1, 0.5 + 0.35 * abs(sin(b.age * 3 + b.sway))); c.beginPath(); c.moveTo(0, -z); c.bezierCurveTo(z, -z * 0.7, z * 0.8, z * 0.8, 0, z); c.bezierCurveTo(-z * 0.8, z * 0.8, -z, -z * 0.7, 0, -z); c.fill(); }
  else if (b.shape === 'heart') { c.beginPath(); c.moveTo(0, z * 0.9); c.bezierCurveTo(-z * 1.5, -z * 0.2, -z * 0.7, -z * 1.2, 0, -z * 0.4); c.bezierCurveTo(z * 0.7, -z * 1.2, z * 1.5, -z * 0.2, 0, z * 0.9); c.fill(); }
  else if (b.shape === 'paper') { c.scale(1, cos(b.age * 9 + b.sway)); c.fillRect(-z / 2, -z * 0.35, z, z * 0.7); }
  else if (b.shape === 'photo') { c.shadowColor = 'rgba(4,9,20,.5)'; c.shadowBlur = 12; c.fillStyle = '#fff'; c.fillRect(-z / 2, -z * 0.6, z, z * 1.2); c.shadowBlur = 0; c.fillStyle = b.color; c.fillRect(-z * 0.42, -z * 0.52, z * 0.84, z * 0.84); }
  else { const k = z * sin(min(1, b.age / b.life) * PI); c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? k * 0.16 : k; c.lineTo(cos(i * PI / 4) * r, sin(i * PI / 4) * r); } c.fill(); }
  c.restore();
}

/** Plays one act. {@code low} is the part of the height, from below, that something else covers. Returns the way to stop it. */
export function play({ canvas, hero, root, code, size, low = 0, onEnd }: { canvas: HTMLCanvasElement; hero: HTMLElement; root: HTMLElement; code: string | null; size: number; low?: number; onEnd: () => void }): () => void {
  const act = ACTS[codeOf(code)], w = canvas.clientWidth, h = canvas.clientHeight, dpr = min(window.devicePixelRatio || 1, w * h > 700000 ? 1.5 : 2), c = canvas.getContext('2d');
  if (!c || !w || !h) { onEnd(); return () => {}; }
  canvas.width = w * dpr; canvas.height = h * dpr;
  const s = new Scene(w, h - low, w / 2, (h - low) * 0.47, size, w < 700 ? 300 : 460); let frame = 0, last = 0, start = 0;
  const loop = (now: number) => {
    if (!start) { start = now; last = now; }
    const dt = min(0.05, (now - last) / 1000), t = (now - start) / 1000; last = now; s.before = s.now; s.now = t;
    if (t <= act.len) act.tick(t, s);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    if (act.rays && t < act.len) { const o = min(1, t * 2) * (1 - part(t, act.len - 0.6, act.len)), r = s.z * 1.9, g = c.createRadialGradient(s.cx, s.cy, 0, s.cx, s.cy, r); g.addColorStop(0, act.rays); g.addColorStop(1, 'transparent'); c.globalAlpha = 0.42 * o; c.fillStyle = g; c.beginPath(); for (let i = 0; i < 12; i++) { const a = t * 0.5 + i * PI / 6; c.moveTo(s.cx, s.cy); c.arc(s.cx, s.cy, r, a, a + 0.24); } c.fill(); }
    if (s.trail.length > 1) { const n = s.trail.length, o = 1 - part(t, 3.7, act.len), b = s.z * 0.075; c.lineCap = c.lineJoin = 'round'; c.lineWidth = b + 0.7; RAINBOW.forEach((col, i) => { c.globalAlpha = 0.86 * o; c.strokeStyle = col; c.beginPath(); for (let k = max(0, n - 230); k < n; k++) c.lineTo(s.trail[k].x, s.trail[k].y + (i - 2.5) * b); c.stroke(); }); }
    s.rings = s.rings.filter((r) => (r.age += dt) < r.life); for (const r of s.rings) { const k = r.age / r.life; c.globalAlpha = (1 - k) * 0.85; c.strokeStyle = r.color; c.lineWidth = r.wide * (1 - k) + 1; c.beginPath(); c.arc(r.x, r.y, out(k) * r.max, 0, 7); c.stroke(); }
    s.bits = s.bits.filter((b) => (b.age += dt) < b.life && b.y < h + 60);
    for (const b of s.bits) { const d = 1 - min(1, b.drag * dt); b.vx *= d; b.vy = b.vy * d + b.g * dt; b.x += (b.vx + (b.sway ? sin(b.age * 2.6 + b.sway) * b.sway : 0)) * dt; b.y += b.vy * dt; b.rot += b.spin * dt; paint(c, b); }
    if (s.flash > 0.01) { c.globalAlpha = s.flash * 0.8; c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); s.flash *= 0.86 ** (dt * 60); } c.globalAlpha = 1;
    const p = act.pose(min(t, act.len), s); hero.style.opacity = String(t > act.len ? 0 : p.o ?? 1); hero.style.transform = `translate3d(${s.cx + (p.x ?? 0) - s.z / 2}px, ${s.cy + (p.y ?? 0) - s.z / 2}px, 0) rotate(${p.r ?? 0}deg) rotateY(${p.ry ?? 0}deg) scale(${p.s ?? 1})`;
    root.style.translate = s.shake > 0.3 ? `${span(-s.shake, s.shake)}px ${span(-s.shake, s.shake)}px` : ''; s.shake *= 0.9 ** (dt * 60);
    if (t < act.len || (s.bits.length && t < act.len + 1.4)) frame = requestAnimationFrame(loop); else { root.style.translate = ''; onEnd(); }
  };
  frame = requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(frame); root.style.translate = ''; };
}
