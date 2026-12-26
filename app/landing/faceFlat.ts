/**
 * The same head without the graphics chip. Some browsers have 3D switched off: old phones, office computers, and any Chrome whose graphics
 * have crashed a few times. The points of faceMesh.ts are turned by hand here and drawn as ordinary lines, so the head still lives.
 */
import { sculpt } from './faceMesh';
import { ease, photosOf, poseOf, DROP, ZOOM, type FaceScene, type Moment } from './faceScene';

/** Lines are sorted into this many strengths, and each strength is drawn in one go. */
const STEPS = 7, ICE = '120,212,255', PALE = '196,240,255', ROSE = '255,96,176';

export async function createFlatFace(canvas: HTMLCanvasElement, sheet: HTMLImageElement): Promise<FaceScene | null> {
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) return null;
  const work = sculpt();
  let step = work.next();
  while (!step.done) { const from = performance.now(); while (!step.done && performance.now() - from < 6) step = work.next(); await new Promise((ok) => { setTimeout(ok, 0); }); }
  const face = step.value;

  /** A set of points with their directions, and where they are on the canvas in this frame. */
  const cloud = (data: Float32Array) => {
    const n = data.length / 6, far = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) far[i] = Math.random() - 0.5;
    return { data, n, far, x: new Float32Array(n), y: new Float32Array(n), lid: new Float32Array(n) };
  };
  type Cloud = ReturnType<typeof cloud>;
  const skin = cloud(face.skin), loops = cloud(face.loops), marks = cloud(face.marks), net = cloud(face.net);
  // The photos in cold light, made once; the sheet itself is used for the ones that are found.
  const cw = sheet.naturalWidth / 4, ch = sheet.naturalHeight / 2;
  const spark = document.createElement('canvas'); spark.width = spark.height = 32;
  const sg = spark.getContext('2d')!, sr = sg.createRadialGradient(16, 16, 0, 16, 16, 16);
  sr.addColorStop(0, '#fff'); sr.addColorStop(0.3, 'rgba(210,244,255,.95)'); sr.addColorStop(0.5, 'rgba(120,212,255,.32)'); sr.addColorStop(1, 'rgba(120,212,255,0)');
  sg.fillStyle = sr; sg.fillRect(0, 0, 32, 32);

  let W = 1, H = 1, dpr = 1, last: Moment | null = null, lx = 0, ly = 0;
  const BANDS = 30, from = new Float32Array(BANDS), to = new Float32Array(BANDS);

  const paint = (m: Moment) => {
    const { found, lit, scan, beam, yaw, pitch } = poseOf(m, lx, ly);
    const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), d = Math.sin(pitch), away = (1 - m.gather) ** 2, sx = (ZOOM * H) / 2, mx = W / 2, my = H / 2;
    const place = (s: Cloud) => {
      const p = s.data;
      for (let i = 0, k = 0; i < s.n; i++, k += 6) {
        const x = p[k] + s.far[i * 3] * 2.1 * away, y = p[k + 1] + s.far[i * 3 + 1] * 2.1 * away, z = p[k + 2] + s.far[i * 3 + 2] * 2.6 * away;
        const x1 = x * a + z * b, z1 = z * a - x * b, y2 = y * c - z1 * d, z2 = z1 * c + y * d, w = 4.6 - z2;
        s.x[i] = mx + (x1 * sx) / w; s.y[i] = my - ((y2 + DROP) * sx) / w;
        s.lid[i] = (p[k + 5] * a - p[k + 3] * b) * c + p[k + 4] * d;
      }
    };
    [skin, loops, marks, net].forEach(place);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.clearRect(0, 0, W, H);

    const photos = photosOf(m, found, lx);
    const photo = (q: (typeof photos)[number]) => {
      if (q.shown < 0.06) return;
      const w = 4.6 - q.z, pw = ((0.31 * q.big * sx) / w) * Math.max(0.12, Math.cos(q.spin)), ph = (0.4 * q.big * sx) / w, x = mx + (q.x * sx) / w - pw / 2, y = my - ((q.y + DROP) * sx) / w - ph / 2;
      const alpha = q.shown * (q.mine + (1 - q.mine) * (0.08 + 0.8 * ease(-1.7, 1.2, q.z)));
      g.globalAlpha = alpha * (0.32 + 0.68 * q.mine);
      g.drawImage(sheet, (q.i % 4) * cw + cw * 0.05, Math.floor(q.i / 4) * ch + ch * 0.04, cw * 0.9, ch * 0.92, x, y, pw, ph);
      g.globalAlpha = alpha;
      if (q.mine < 1) { g.fillStyle = `rgba(20,60,130,${0.5 * (1 - q.mine)})`; g.fillRect(x, y, pw, ph); }
      g.strokeStyle = q.mine > 0.5 ? '#ff5cae' : '#56a4d0'; g.lineWidth = 1.4; g.strokeRect(x, y, pw, ph);
      g.globalAlpha = 1;
    };
    photos.filter((q) => q.z < 0).forEach(photo);

    // The glass skin: the outline of the head, found row by row, filled with a cool light from the left and a rose one from the right.
    if (m.gather > 0.7) {
      let top = Infinity, low = -Infinity, left = Infinity, right = -Infinity;
      for (let i = 0; i < skin.n; i++) { if (skin.y[i] < top) top = skin.y[i]; if (skin.y[i] > low) low = skin.y[i]; if (skin.x[i] < left) left = skin.x[i]; if (skin.x[i] > right) right = skin.x[i]; }
      from.fill(Infinity); to.fill(-Infinity);
      const row = (low - top) / BANDS || 1;
      for (let i = 0; i < skin.n; i++) { const r = Math.min(BANDS - 1, Math.floor((skin.y[i] - top) / row)); if (skin.x[i] < from[r]) from[r] = skin.x[i]; if (skin.x[i] > to[r]) to[r] = skin.x[i]; }
      const shape = new Path2D();
      const side: [number, number][] = [];
      for (let r = 0; r < BANDS; r++) if (from[r] < Infinity) side.push([from[r], top + (r + 0.5) * row]);
      for (let r = BANDS - 1; r >= 0; r--) if (to[r] > -Infinity) side.push([to[r], top + (r + 0.5) * row]);
      side.forEach(([x, y], i) => { const [nx, ny] = side[(i + 1) % side.length]; if (i) shape.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2); else shape.moveTo((x + nx) / 2, (y + ny) / 2); });
      shape.closePath();
      g.save(); g.globalAlpha = ease(0.72, 1, m.gather); g.clip(shape);
      const wide = right - left, light = g.createRadialGradient(left + wide * 0.36, top + (low - top) * 0.34, wide * 0.05, left + wide * 0.5, top + (low - top) * 0.5, wide * 0.78);
      light.addColorStop(0, 'rgba(26,96,176,.95)'); light.addColorStop(0.55, 'rgba(9,42,100,.94)'); light.addColorStop(1, 'rgba(5,22,60,.95)');
      g.fillStyle = light; g.fillRect(left - 2, top - 2, wide + 4, low - top + 4);
      const warm = g.createLinearGradient(left + wide * 0.45, 0, right, 0);
      warm.addColorStop(0, `rgba(${ROSE},0)`); warm.addColorStop(1, `rgba(${ROSE},${0.14 + 0.3 * found})`);
      g.fillStyle = warm; g.fillRect(left - 2, top - 2, wide + 4, low - top + 4);
      if (beam > 0.01) {
        const y = my - ((scan * c + DROP) * sx) / 4, band = g.createLinearGradient(0, y - 26, 0, y + 14);
        band.addColorStop(0, `rgba(${ROSE},0)`); band.addColorStop(0.62, `rgba(255,150,200,${0.75 * beam})`); band.addColorStop(1, `rgba(${ROSE},0)`);
        g.fillStyle = band; g.fillRect(left - 2, y - 26, wide + 4, 40);
      }
      g.restore();
    }

    g.globalCompositeOperation = 'lighter';
    const seen = 0.12 + 0.88 * m.gather ** 3;
    const strokes = (count: number, ends: (i: number) => [Cloud, number, number], strength: (s: Cloud, i: number) => number, color: string, width: number, main: number) => {
      const paths = Array.from({ length: STEPS + 1 }, () => new Path2D());
      for (let i = 0; i < count; i++) {
        const [s, p, q] = ends(i), v = strength(s, p) * ease(-0.12, 0.22, (s.lid[p] + s.lid[q]) / 2);
        const k = Math.min(STEPS, Math.round(v * STEPS));
        if (k > 0) { paths[k].moveTo(s.x[p], s.y[p]); paths[k].lineTo(s.x[q], s.y[q]); }
      }
      g.lineWidth = width;
      for (let k = 1; k <= STEPS; k++) { g.strokeStyle = `rgba(${color},${((k / STEPS) * main * seen).toFixed(3)})`; g.stroke(paths[k]); }
    };
    const rim = (s: Cloud, i: number) => 1 - Math.min(1, Math.max(0, s.lid[i]));
    const near = (s: Cloud, i: number) => Math.exp(-Math.abs(s.data[i * 6 + 1] - scan) * 9) * beam;
    strokes(face.grid.length / 2, (i) => [skin, face.grid[i * 2], face.grid[i * 2 + 1]], (s, i) => Math.min(1, 0.36 + 0.55 * rim(s, i) ** 2 + 0.6 * near(s, i)), ICE, 0.9, 0.78);
    strokes(loops.n / 2, (i) => [loops, i * 2, i * 2 + 1], () => 1, PALE, 3.2, 0.2);
    strokes(loops.n / 2, (i) => [loops, i * 2, i * 2 + 1], (s, i) => 0.8 + 0.2 * rim(s, i), PALE, 1.3, 0.95);
    const read = (s: Cloud, i: number) => (beam < 0.001 || s.data[i * 6 + 1] >= scan ? lit * m.gather : 0);
    strokes(net.n / 2, (i) => [net, i * 2, i * 2 + 1], (s, i) => read(s, i) * (0.6 + 0.4 * found), found > 0.5 ? ROSE : ICE, 1.1, 0.8);
    const dot = Math.min(W, H) * 0.052 * (1 + 0.35 * Math.sin(found * Math.PI));
    for (let i = 0; i < marks.n; i++) {
      g.globalAlpha = Math.min(1, 0.3 + 0.7 * read(marks, i) + near(marks, i)) * ease(-0.15, 0.2, marks.lid[i]) * seen;
      g.drawImage(spark, marks.x[i] - dot / 2, marks.y[i] - dot / 2, dot, dot);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    photos.filter((q) => q.z >= 0).forEach(photo);
  };

  return {
    size(v) {
      W = v.width; H = v.height; dpr = Math.min(v.dpr, 1.5);
      const w = Math.round(W * dpr), h = Math.round(H * dpr);
      if (canvas.width === w && canvas.height === h) return;
      canvas.width = w; canvas.height = h;
      if (last) paint(last);
    },
    draw(m) {
      last = m;
      lx += (m.x - lx) * 0.14; ly += (m.y - ly) * 0.14; // drawn half as often as on a graphics chip, so it follows in bigger steps
      paint(m);
      return true;
    },
    end() {},
  };
}
