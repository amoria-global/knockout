/**
 * A head, sculpted from formulas. No model file and nobody's face: a skull shape with a brow, eye sockets, a nose, lips and a chin pressed
 * into it. The height runs from 1 at the crown to -1 under the chin, z comes towards the viewer.
 */
type V3 = [number, number, number];
export interface FaceMesh {
  /** x, y, z, then the direction the surface faces, for each point. */
  skin: Float32Array;
  solid: Uint16Array;
  grid: Uint16Array;
  /** Loops drawn brighter: eyes, lips, the zone round the nose, the edge of the face. In pairs, same six numbers a point. */
  loops: Float32Array;
  /** The points a scan reads, and the net between them. */
  marks: Float32Array;
  net: Float32Array;
}

const bell = (x: number, s: number) => Math.exp(-((x / s) ** 2));
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** A soft curve through a few measured points. */
function curve(points: [number, number][]) {
  const n = points.length, m = points.map((_, i) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); });
  return (x: number) => {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points[n - 1][0]) return points[n - 1][1];
    let i = 0;
    while (points[i + 1][0] < x) i++;
    const [x0, y0] = points[i], [x1, y1] = points[i + 1], h = x1 - x0, t = (x - x0) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m[i + 1];
  };
}
/** Half the width and the depth of the head at each height, against a plain egg. */
const wide = curve([[-1, 0.98], [-0.9, 0.95], [-0.78, 0.915], [-0.62, 0.91], [-0.45, 0.93], [-0.3, 0.95], [-0.1, 0.97], [0.1, 1], [0.3, 1.045], [0.5, 1.085], [0.7, 1.12], [0.85, 1.13], [1, 1.12]]);
const deep = curve([[-1, 1.5], [-0.9, 1.44], [-0.76, 1.3], [-0.62, 1.12], [-0.46, 1.06], [-0.3, 0.985], [-0.1, 0.94], [0.1, 0.945], [0.28, 1.01], [0.5, 1.05], [0.7, 1.05], [1, 1]]);
const W = 0.71, D = 0.84, EYE = { x: 0.268, y: 0.085 };

const halfWidth = (y: number) => W * Math.sqrt(Math.max(0, 1 - y * y)) * wide(y);
/** The features, as how far the skin stands out in front of the skull. */
function relief(x: number, y: number) {
  const a = Math.abs(x);
  // The nose: a ridge that widens and rises to the tip, then turns under quickly.
  const run = step(0.2, -0.17, y), under = step(-0.262, -0.2, y);
  let z = (0.035 + 0.215 * run ** 1.5) * under * step(0.24, 0.12, y) * bell(x, 0.052 + 0.045 * run);
  z += 0.03 * bell(x, 0.062) * bell(y + 0.175, 0.05);
  z += 0.082 * bell(a - 0.098, 0.04) * bell(y + 0.187, 0.042);
  z -= 0.03 * bell(a - 0.055, 0.022) * bell(y + 0.235, 0.018);
  // Eyes: a deep socket, the round of the eye inside it, the brow above.
  z -= 0.125 * bell(a - EYE.x + 0.015, 0.155) * bell(y - EYE.y - 0.005, 0.09);
  z += 0.075 * bell(a - EYE.x, 0.088) * bell(y - EYE.y, 0.055);
  z += 0.052 * bell(a - 0.25, 0.17) * bell(y - 0.235, 0.05);
  z -= 0.02 * bell(x, 0.07) * bell(y - 0.25, 0.06);
  // Cheekbones and the hollow under them.
  z += 0.05 * bell(a - 0.4, 0.14) * bell(y + 0.09, 0.105);
  z -= 0.045 * bell(a - 0.4, 0.13) * bell(y + 0.4, 0.15);
  // Lips, the line between them, the dip above and the fold below.
  z += 0.068 * bell(x, 0.17) * bell(y + 0.412, 0.036) * (1 - 0.22 * bell(x, 0.022));
  z += 0.075 * bell(x, 0.14) * bell(y + 0.505, 0.043);
  z -= 0.042 * bell(x, 0.18) * bell(y + 0.455, 0.013);
  z -= 0.02 * bell(x, 0.022) * bell(y + 0.32, 0.05);
  z -= 0.03 * bell(x, 0.2) * bell(y + 0.605, 0.04);
  z += 0.05 * bell(x, 0.15) * bell(y + 0.78, 0.09);
  z -= 0.018 * bell(a - 0.25, 0.03) * bell(y + 0.36, 0.11);
  return z;
}
/** The skin in front of a place on the face. */
export function front(x: number, y: number): number {
  const w = Math.max(1e-4, halfWidth(y)), s = Math.min(0.9999, Math.abs(x) / w), c = Math.sqrt(1 - s * s);
  return D * Math.sqrt(Math.max(0, 1 - y * y)) * deep(y) * c ** 0.8 + relief(x, y) * step(0.12, 0.5, c);
}
/** The lines of the grid part round the eyes and the mouth, the way a real face net does. */
function part(x: number, y: number): [number, number] {
  let px = x, py = y;
  for (const [cx, cy, rx, ry, k] of [[EYE.x, EYE.y, 0.19, 0.12, 0.62], [-EYE.x, EYE.y, 0.19, 0.12, 0.62], [0, -0.455, 0.24, 0.12, 0.42], [0, -0.13, 0.1, 0.2, -0.22]]) {
    const dx = (x - cx) / rx, dy = (y - cy) / ry, g = k * Math.exp(-(dx * dx + dy * dy) * 0.9);
    px += (x - cx) * g; py += (y - cy) * g;
  }
  return [px, py];
}

const COLS = 72, ROWS = 90, EACH_COL = 3, EACH_ROW = 3, TURN = (112 * Math.PI) / 180;

/** The whole head at once. */
export function buildFace(): FaceMesh {
  const work = sculpt();
  for (;;) { const s = work.next(); if (s.done) return s.value; }
}
/** The same work in small pieces, so that a slow phone can answer a finger in between. */
export function* sculpt(): Generator<void, FaceMesh> {
  const at: V3[] = [];
  for (let r = 0; r <= ROWS; r++) { if (r % 6 === 5) yield; for (let c = 0; c <= COLS; c++) {
    const lat = Math.PI * (0.012 + 0.976 * (r / ROWS)), lon = -TURN + 2 * TURN * (c / COLS);
    const y0 = Math.cos(lat), w = halfWidth(y0), x0 = w * Math.sin(lon), facing = Math.cos(lon);
    if (facing > 0.12) {
      const soft = step(0.12, 0.45, facing), [px, py] = part(x0, y0), x = x0 + (px - x0) * soft, y = y0 + (py - y0) * soft;
      at.push([x, y, front(x, y)]);
    } else {
      // Behind the temples the skull rounds off to the back.
      const z = D * Math.sqrt(1 - y0 * y0) * deep(y0);
      at.push([x0, y0, z * (facing > 0 ? facing ** 0.8 : -Math.abs(facing) * 0.9)]);
    }
  } }
  const id = (r: number, c: number) => r * (COLS + 1) + c;
  const skin = new Float32Array(at.length * 6);
  for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) {
    const p = at[id(r, c)], a = at[id(r, Math.max(0, c - 1))], b = at[id(r, Math.min(COLS, c + 1))], u = at[id(Math.max(0, r - 1), c)], d = at[id(Math.min(ROWS, r + 1), c)];
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [u[0] - d[0], u[1] - d[1], u[2] - d[2]];
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(n[0], n[1], n[2]) || 1;
    skin.set([...p, n[0] / l, n[1] / l, n[2] / l], id(r, c) * 6);
  }
  yield;
  const solid: number[] = [], grid: number[] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    solid.push(id(r, c), id(r + 1, c), id(r, c + 1), id(r, c + 1), id(r + 1, c), id(r + 1, c + 1));
    if (r % EACH_ROW === 0) grid.push(id(r, c), id(r, c + 1));
    if (c % EACH_COL === 0) grid.push(id(r, c), id(r + 1, c));
  }

  yield;
  const loops: number[] = [];
  const lift = (x: number, y: number, up = 0.006): number[] => {
    const h = 0.004, nx = -(front(x + h, y) - front(x - h, y)) / (2 * h), ny = -(front(x, y + h) - front(x, y - h)) / (2 * h), l = Math.hypot(nx, ny, 1);
    return [x, y, front(x, y) + up, nx / l, ny / l, 1 / l];
  };
  const draw = (pts: [number, number][], closed = true) => {
    for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) loops.push(...lift(...pts[i]), ...lift(...pts[(i + 1) % pts.length]));
  };
  const round = (f: (t: number) => [number, number], n = 56) => Array.from({ length: n }, (_, i) => f((i / n) * 2 * Math.PI));
  /** A smooth closed line through a few points on the right half, mirrored to the left. */
  const mirrored = (half: [number, number][]) => {
    const all = [...half, ...half.slice(1, -1).reverse().map(([x, y]): [number, number] => [-x, y])], n = all.length, out: [number, number][] = [];
    for (let i = 0; i < n; i++) for (let k = 0; k < 8; k++) {
      const t = k / 8, [a, b, c, d] = [all[(i - 1 + n) % n], all[i], all[(i + 1) % n], all[(i + 2) % n]];
      const q = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      out.push([q(0), q(1)]);
    }
    return out;
  };
  for (const s of [1, -1]) {
    const lid = (k: number) => round((t) => [s * (EYE.x + Math.cos(t) * 0.128 * k), EYE.y + Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** 0.85 * (Math.sin(t) > 0 ? 0.052 : 0.04) * k + Math.cos(t) * 0.01]);
    draw(lid(1)); draw(lid(1.22));
    draw(round((t) => [s * EYE.x + Math.cos(t) * 0.036, EYE.y + 0.006 + Math.sin(t) * 0.036], 28));
    draw(round((t) => [s * EYE.x + Math.cos(t) * 0.014, EYE.y + 0.006 + Math.sin(t) * 0.014], 16));
    yield;
  }
  const lipTop = (x: number) => -0.452 + 0.066 * (1 - (x / 0.205) ** 2) ** 0.85 * (1 - 0.2 * bell(x, 0.028)), lipLow = (x: number) => -0.452 - 0.092 * (1 - (x / 0.205) ** 2) ** 0.8;
  const across = Array.from({ length: 33 }, (_, i) => -0.2045 + (0.409 * i) / 32);
  draw([...across.map((x): [number, number] => [x, lipTop(x)]), ...across.slice(1, -1).reverse().map((x): [number, number] => [x, lipLow(x)])]);
  draw(across.map((x): [number, number] => [x, -0.455 + 0.006 * Math.cos((x / 0.2) * Math.PI)]), false);
  draw(mirrored([[0, 0.27], [0.105, 0.2], [0.12, 0.03], [0.165, -0.15], [0.262, -0.3], [0.232, -0.375], [0.12, -0.352], [0, -0.345]]));
  draw(mirrored([[0, 0.83], [0.3, 0.765], [0.52, 0.53], [0.605, 0.23], [0.6, -0.05], [0.565, -0.35], [0.455, -0.63], [0.25, -0.83], [0, -0.885]]));

  yield;
  // Ears: a rim and an inner fold, standing out from the side of the head.
  for (const s of [1, -1]) {
    const ear = (k: number, t: number): number[] => {
      const up = Math.sin(t), out = (0.5 + 0.5 * Math.cos(t)) ** 0.8 * (0.135 + 0.03 * up) * k + 0.012, n = [s * 0.45, 0.05, 0.89];
      return [s * (0.7 + out * 0.86), -0.02 + up * 0.205 * k * (up > 0 ? 1 : 0.92), -0.04 - out * 0.55, ...n];
    };
    const m = 30;
    for (const k of [1, 0.9, 0.62, 0.34]) for (let i = 0; i < m; i++) loops.push(...ear(k, (i / m) * 2 * Math.PI), ...ear(k, ((i + 1) / m) * 2 * Math.PI));
    for (let i = 0; i < m; i += 3) loops.push(...ear(1, (i / m) * 2 * Math.PI), ...ear(0.62, (i / m) * 2 * Math.PI));
  }

  const half: [number, number][] = [[0.268, 0.137], [0.14, 0.08], [0.396, 0.095], [0.268, 0.045], [0.13, 0.2], [0.26, 0.262], [0.41, 0.21], [0.115, -0.2], [0.205, -0.452], [0.09, -0.392], [0.4, -0.1], [0.36, -0.33], [0.5, 0.05], [0.56, -0.2], [0.45, -0.52], [0.26, -0.75], [0.2, 0.5], [0.45, 0.42], [0.12, -0.62]];
  const spots: [number, number][] = [[0, 0.62], [0, 0.36], [0, 0.18], [0, 0], [0, -0.17], [0, -0.31], [0, -0.55], [0, -0.82], ...half, ...half.map(([x, y]): [number, number] => [-x, y])];
  const marks = spots.flatMap(([x, y]) => lift(x, y, 0.014));
  // The net between the points: every triangle whose circle holds no other point.
  const pairs = new Set<string>(), n = spots.length;
  for (let i = 0; i < n; i++) { if (i % 3 === 0) yield; for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    const [ax, ay] = spots[i], [bx, by] = spots[j], [cx, cy] = spots[k], d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    if (Math.abs(d) < 1e-6) continue;
    const a2 = ax * ax + ay * ay, b2 = bx * bx + by * by, c2 = cx * cx + cy * cy, ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d, uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d, r2 = (ax - ux) ** 2 + (ay - uy) ** 2;
    if (spots.every(([x, y], q) => q === i || q === j || q === k || (x - ux) ** 2 + (y - uy) ** 2 > r2 - 1e-9)) for (const [p, q] of [[i, j], [j, k], [i, k]]) pairs.add(`${p},${q}`);
  } }
  // Each line of the net is laid over the skin in short pieces, so it bends with the face instead of cutting through it.
  const net: number[] = [];
  let laid = 0;
  for (const pair of pairs) {
    if (++laid % 16 === 0) yield;
    const [p, q] = pair.split(',').map(Number), parts = 7;
    for (let i = 0; i < parts; i++) for (const t of [i / parts, (i + 1) / parts]) net.push(...lift(spots[p][0] + (spots[q][0] - spots[p][0]) * t, spots[p][1] + (spots[q][1] - spots[p][1]) * t, 0.01));
  }
  return { skin, solid: new Uint16Array(solid), grid: new Uint16Array(grid), loops: new Float32Array(loops), marks: new Float32Array(marks), net: new Float32Array(net) };
}
