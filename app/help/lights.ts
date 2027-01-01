/**
 * The garland behind the questions, as a lens sees it. Out of focus every bulb is a wide soft disc; in focus they are points of light on
 * their strings. One number, {@code focus}, moves the whole picture between the two, as the ring of a lens does.
 */
export interface Lights { /** 0 is far out of focus, 1 is sharp. */ focus(to: number): void; /** Where somebody points, from -1 to 1. */ point(x: number, y: number): void; day(on: boolean): void; size(): void; run(on: boolean): void; end(): void }
interface Bulb { x: number; y: number; z: number; r: number; c: number; at: number }
const NIGHT = ['255,196,92', '255,128,66', '242,12,143', '120,164,255', '255,231,178'], DAY = ['255,176,48', '255,120,84', '242,12,143', '64,116,226', '255,202,104'];
/** The strings: from one side to the other, hanging through. Shares of the width and the height. */
const STRINGS = [[-.05, .1, .27, -.05, .24], [.73, -.05, 1.05, .1, .24], [-.04, .42, .2, .62, .2], [.2, .62, .8, .62, .26], [.8, .62, 1.04, .42, .2]];

/** On a phone they hang below the search, so that the heading stays free. */
const NARROW = [[-.12, .4, 1.12, .45, .06], [-.12, .6, 1.12, .56, .22]];

export function buildLights(canvas: HTMLCanvasElement, day: boolean, calm: boolean): Lights | null {
  const g = canvas.getContext('2d'); if (!g) return null;
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const on = ([x0, y0, x1, y1, sag]: number[], t: number) => ({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t + sag * 4 * t * (1 - t) });
  let strings = STRINGS, bulbs: Bulb[] = [];
  const hang = (narrow: boolean) => { strings = narrow ? NARROW : STRINGS; seed = 11; bulbs = strings.flatMap((s) => { const n = Math.round((s[2] - s[0]) * (narrow ? 12 : 24)); return Array.from({ length: n }, (_, i) => { const p = on(s, (i + .5) / n); return { ...p, z: .7 + rnd() * .6, r: .6 + rnd() * .7, c: Math.floor(rnd() * 5), at: rnd() * 6.3 }; }); }); };
  let w = 0, h = 0, f = 0, goal = .12, light = day, px = 0, py = 0, tx = 0, ty = 0, live = false, frame = 0, last = 0, clock = 0;
  const draw = () => {
    g.clearRect(0, 0, w, h); const e = f * f * (3 - 2 * f), wide = Math.min(w, 1500) / 1500, col = light ? DAY : NIGHT;
    if (e > .12) { g.lineWidth = 1.4; g.strokeStyle = `rgba(${light ? '20,40,90' : '190,206,240'},${(e - .12) * .36})`; for (const s of strings) { g.beginPath(); for (let i = 0; i <= 26; i++) { const p = on(s, i / 26), x = p.x * w + px * 14, y = p.y * h + py * 9; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); } }
    g.globalCompositeOperation = light ? 'source-over' : 'lighter';
    for (const b of bulbs) {
      const far = (1 - e) * (46 + 62 * wide) * b.r, r = 3.4 + far, x = b.x * w + px * 14 * b.z + Math.sin(clock * .3 + b.at) * 7 * (1 - e), y = b.y * h + py * 9 * b.z + Math.cos(clock * .24 + b.at) * 6 * (1 - e), glow = .86 + .14 * Math.sin(clock * 1.7 + b.at), a = ((light ? .1 : .085) + e * e * .9) * glow;
      if (e > .5) { const q = g.createRadialGradient(x, y, 0, x, y, 26); q.addColorStop(0, `rgba(${col[b.c]},${(e - .5) * (light ? .7 : .9)})`); q.addColorStop(1, `rgba(${col[b.c]},0)`); g.fillStyle = q; g.beginPath(); g.arc(x, y, 26, 0, 6.3); g.fill(); }
      g.fillStyle = `rgba(${col[b.c]},${a})`; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
      // A disc out of focus is a little brighter at its edge, as from a real lens.
      if (e < .8) { g.lineWidth = 1.6; g.strokeStyle = `rgba(${col[b.c]},${a * 1.5 * (1 - e)})`; g.stroke(); }
    }
    g.globalCompositeOperation = 'source-over';
  };
  const step = (now: number) => { frame = live ? requestAnimationFrame(step) : 0; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; clock += dt; f += (goal - f) * Math.min(1, dt * 4.2); px += (tx - px) * Math.min(1, dt * 3); py += (ty - py) * Math.min(1, dt * 3); draw(); };
  const size = () => { const k = Math.min(1.5, window.devicePixelRatio || 1); w = canvas.clientWidth; h = canvas.clientHeight; if (!w || !h) return; if (!bulbs.length || (w < 768) !== (strings === NARROW)) hang(w < 768); canvas.width = w * k; canvas.height = h * k; g.setTransform(k, 0, 0, k, 0, 0); draw(); };
  size();
  return {
    focus(x) { goal = x; if (calm || !live) { f = x; draw(); } }, point(x, y) { tx = x; ty = y; }, day(x) { light = x; draw(); }, size,
    run(x) { if (calm || x === live) return; live = x; if (x) { last = performance.now(); frame = requestAnimationFrame(step); } else cancelAnimationFrame(frame); }, end() { live = false; cancelAnimationFrame(frame); },
  };
}
