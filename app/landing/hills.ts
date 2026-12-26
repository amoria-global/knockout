/**
 * Rwanda as land, not as a plan: the country tips back and its hills rise. The shape is an illustration made from a few real places: the
 * volcanoes in the north west, the long ridge above Lake Kivu, the northern highlands, and the low east. It is drawn on the ordinary
 * canvas, row by row from the far north to the south, so a near hill hides what is behind it and no 3D graphics are needed.
 */
import { flat, toScreen, type View } from './world';

const RAD = Math.PI / 180, MIDDLE: [number, number] = [29.88, -1.94];
/** Longitude, latitude, metres above the land around it, and how wide it is in degrees. */
const PEAKS = [
  [29.447, -1.507, 1500, 0.075], [29.592, -1.388, 1000, 0.065], [29.678, -1.383, 1350, 0.075], // the volcanoes
  [30.05, -1.6, 620, 0.17], [29.75, -1.68, 520, 0.12], [29.36, -2.45, 480, 0.16], // highlands and Nyungwe
];

/** Metres above the sea, near enough to recognise the country by. */
export function height(lon: number, lat: number): number {
  const ridge = 29.42 + Math.max(0, lat + 1.95) * 0.45 - Math.max(0, -lat - 1.95) * 0.06;
  let m = 1330 + 330 / (1 + Math.exp((lon - 30.28) * 9)) + 900 * Math.exp(-(((lon - ridge) / 0.17) ** 2));
  for (const [x, y, h, w] of PEAKS) m += h * Math.exp(-((lon - x) ** 2 + (lat - y) ** 2) / (2 * w * w));
  return m + 125 * Math.sin(lon * 71) * Math.sin(lat * 83) + 60 * Math.sin(lon * 133 + lat * 97);
}

export interface Look { /** 0 lying flat, 1 fully risen. */ rise: number; yaw: number; tilt: number; /** The town the light is on, in degrees. */ light: [number, number] | null; /** Seconds since it was chosen. */ since: number }
export interface Hills {
  /** Where a place on the land is on the screen, and how large things are there. */
  at: (v: View, l: Look, lon: number, lat: number) => [number, number, number];
  draw: (g: CanvasRenderingContext2D, v: View, l: Look, time: number, dpr: number) => void;
}

export function createHills(rw: number[]): Hills {
  const n = rw.length / 2, [ox, oy] = flat(...MIDDLE);
  const fx = new Float32Array(n), fy = new Float32Array(n), up = new Float32Array(n), seed = new Float32Array(n);
  const rows = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const lon = rw[i * 2], lat = rw[i * 2 + 1];
    [fx[i], fy[i]] = flat(lon, lat); fx[i] -= ox; fy[i] -= oy;
    up[i] = (height(lon, lat) - 1250) / 3000; seed[i] = Math.random();
    rows.set(lat, [...(rows.get(lat) ?? []), i]);
  }
  // From the north to the south, each row cut where the border bites into it.
  const lines: number[][] = [];
  for (const lat of [...rows.keys()].sort((a, b) => b - a)) {
    let run: number[] = [];
    for (const i of rows.get(lat)!.sort((a, b) => fx[a] - fx[b])) { if (run.length && fx[i] - fx[run[run.length - 1]] > 0.06 * RAD) { lines.push(run); run = []; } run.push(i); }
    lines.push(run);
  }
  const COLORS = ['#4f9cf0', '#86c4ff', '#cfe8ff', '#ffffff', '#ff8fc8'];

  const pad = document.createElement('canvas'), g = pad.getContext('2d', { willReadFrequently: true });
  let last = '', skip = false;
  const lay = (v: View, l: Look) => {
    const [mx, my] = toScreen(v, ...MIDDLE), cy = Math.cos(l.yaw * l.rise), sy = Math.sin(l.yaw * l.rise), ct = Math.cos(l.tilt * l.rise), st = Math.sin(l.tilt * l.rise), far = 1700;
    return (x: number, y: number, h: number): [number, number, number] => {
      const X = x * v.k, Y = y * v.k, a = X * cy - Y * sy, b = X * sy + Y * cy, z = h * v.k * 0.0112 * l.rise, s = far / (far - b * st - z * ct);
      return [mx + a * s, my + (b * ct - z * st) * s + v.k * 0.0035 * l.rise, s];
    };
  };
  return {
    at(v, l, lon, lat) { const [x, y] = flat(lon, lat); return lay(v, l)(x - ox, y - oy, (height(lon, lat) - 1250) / 3000); },
    draw(to, v, l, time, dpr) {
      // Drawn beside the page by the processor, only as large as the country, and every second frame while the camera stands still.
      const [mx, my] = toScreen(v, ...MIDDLE), left = Math.max(0, Math.floor(mx - v.k * 0.024)), top = Math.max(0, Math.floor(my - v.k * 0.036)), wide = Math.min(v.W, Math.ceil(mx + v.k * 0.024)) - left, high = Math.min(v.H, Math.ceil(my + v.k * 0.027)) - top, d = Math.min(dpr, 1.5);
      if (!g || wide < 2 || high < 2) return;
      const view = [v.k.toFixed(1), left, top, wide, high, d, l.rise.toFixed(3)].join();
      if (view === last && (skip = !skip)) { to.globalAlpha = 1; to.drawImage(pad, left, top, wide, high); return; }
      last = view;
      const w = Math.round(wide * d), h = Math.round(high * d);
      if (pad.width !== w || pad.height !== h) { pad.width = w; pad.height = h; }
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(d, 0, 0, d, -left * d, -top * d);
      const put = lay(v, l), from = l.light ? flat(...l.light) : null, size = Math.min(5.2, Math.max(1.9, v.k * 0.00039));
      const px = Math.max(4, Math.round(size * 1.02 * d));
      const reach = l.since * 0.026, fade = Math.exp(-l.since * 1.1);
      g.globalCompositeOperation = 'source-over';
      for (const line of lines) {
        const pts: [number, number, number, number, number][] = [];
        for (const i of line) {
          const d = from ? Math.hypot(fx[i] + ox - from[0], fy[i] + oy - from[1]) : 9;
          // Choosing a town sends one wave through the hills.
          const wave = fade > 0.02 ? 0.34 * fade * Math.exp(-(((d - reach) / 0.0021) ** 2)) : 0;
          pts.push([...put(fx[i], fy[i], up[i] + wave), i, Math.exp(-d / 0.0034) + wave * 2.4]);
        }
        if (pts.length > 1 && l.rise > 0.02) {
          const first = put(fx[line[0]], fy[line[0]], -0.16), last = put(fx[line[line.length - 1]], fy[line[line.length - 1]], -0.16);
          g.globalAlpha = 0.93 * l.rise; g.fillStyle = '#062352';
          g.beginPath(); g.moveTo(first[0] - 3, first[1]);
          for (const p of pts) g.lineTo(p[0], p[1]);
          g.lineTo(last[0] + 3, last[1]); g.closePath(); g.fill();
          g.globalAlpha = 0.34 * l.rise; g.strokeStyle = '#7dbcff'; g.lineWidth = 1;
          g.beginPath(); pts.forEach((p, q) => (q ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
        }
        g.setTransform(1, 0, 0, 1, 0, 0);
        // A dot is two crossed bars, which at this size is a round dot. Copying a small picture two thousand times a frame cost ten times more.
        let ink = -1;
        for (const [x, y, , i, near] of pts) {
          const e = up[i] * l.rise, tone = near > 0.42 ? 4 : e > 0.62 ? 3 : e > 0.36 ? 2 : e > 0.12 ? 1 : l.rise > 0.5 ? 0 : 2, r = tone === 4 ? px + 1 : px, cx = Math.round((x - left) * d - r / 2), cy = Math.round((y - top) * d - r / 2);
          if (tone !== ink) { ink = tone; g.fillStyle = COLORS[tone]; }
          g.globalAlpha = Math.min(1, v.near * (0.58 + 0.42 * Math.sin(time * (0.5 + seed[i] * 1.7) + seed[i] * 40) ** 2 + near));
          g.fillRect(cx + 1, cy, r - 2, r);
          g.fillRect(cx, cy + 1, 1, r - 2); g.fillRect(cx + r - 1, cy + 1, 1, r - 2);
        }
        g.setTransform(d, 0, 0, d, -left * d, -top * d);
      }
      g.globalAlpha = 1; to.globalAlpha = 1; to.globalCompositeOperation = 'source-over';
      to.drawImage(pad, left, top, wide, high);
    },
  };
}
