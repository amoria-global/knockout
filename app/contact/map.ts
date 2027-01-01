/**
 * The streets of Kigali around our office, drawn from open data (public/contact/kigali.json, made from OpenStreetMap). The still part is
 * drawn once and kept; only the cars, and now and then an aeroplane, move over it. Night shows the city as its lights, day as paper.
 * One step in the file is 5 metres, and 0,0 is the door of the office.
 */
type Line = number[];
interface City { big: Line[]; mid: Line[]; small: Line[]; water: Line[]; run: Line[] }
interface Road { at: number[]; far: number[]; long: number }
export interface Look { /** Where the office stands, in pixels. */ x: number; y: number; /** Pixels for each step of 5 metres. */ k: number }
export interface Streets { size(): void; day(on: boolean): void; run(on: boolean): void; end(): void }

const NIGHT = { ground: '#0b111d', water: '#0a1a33', small: 'rgba(132,160,214,.20)', mid: 'rgba(255,190,112,.40)', big: 'rgba(255,196,120,.78)', glow: 'rgba(255,150,60,.16)', run: 'rgba(156,194,255,.6)', go: '#fff3d6', back: '#ff5a6e' };
const DAY = { ground: '#eef2f8', water: '#cfe0f4', small: '#ffffff', mid: '#ffffff', big: '#ffffff', glow: 'rgba(8,58,133,.13)', run: '#b9c6da', go: '#083A85', back: '#E00B84' };

/** The file writes each point as the step from the one before. */
const spread = (l: Line): Line => { const o = l.slice(0, 2); for (let i = 2; i < l.length; i += 2) o.push(o[i - 2] + l[i], o[i - 1] + l[i + 1]); return o; };
const measure = (at: Line): Road => { const far = [0]; for (let i = 2; i < at.length; i += 2) far.push(far[far.length - 1] + Math.hypot(at[i] - at[i - 2], at[i + 1] - at[i - 1])); return { at, far, long: far[far.length - 1] }; };

export function buildStreets(canvas: HTMLCanvasElement, raw: City, look: (w: number, h: number) => Look, isDay: boolean, calm: boolean): Streets | null {
  const g = canvas.getContext('2d'); if (!g) return null;
  const city = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, (v as Line[]).map(spread)])) as unknown as City;
  const roads = [...city.big, ...city.mid].map(measure).filter((r) => r.long > 90), all = roads.reduce((n, r) => n + r.long, 0);
  const plate = document.createElement('canvas'), p = plate.getContext('2d')!;
  let day = isDay, w = 0, h = 0, dpr = 1, at: Look = { x: 0, y: 0, k: .4 }, on = false, frame = 0, last = 0, born = 0, seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const cars = Array.from({ length: 84 }, () => { let n = rnd() * all, i = 0; while (n > roads[i].long && i < roads.length - 1) n -= roads[i++].long; return { r: roads[i], s: n, v: (rnd() < .5 ? -1 : 1) * (5 + rnd() * 7), seg: 1 }; });
  const runway = city.run.map(measure).sort((a, b) => b.long - a.long)[0];

  const paint = () => {
    const c = day ? DAY : NIGHT; p.setTransform(dpr, 0, 0, dpr, 0, 0); p.fillStyle = c.ground; p.fillRect(0, 0, w, h);
    p.setTransform(dpr * at.k, 0, 0, dpr * at.k, dpr * at.x, dpr * at.y); p.lineJoin = p.lineCap = 'round';
    const draw = (ls: Line[], colour: string, wide: number, fill = false) => { p.beginPath(); for (const l of ls) { p.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) p.lineTo(l[i], l[i + 1]); } if (fill) { p.fillStyle = colour; p.fill(); } else { p.strokeStyle = colour; p.lineWidth = wide / at.k; p.stroke(); } };
    draw(city.water, c.water, 1, true);
    if (day) { draw(city.small, '#d9e1ec', 2.2); draw(city.mid, '#ccd7e6', 4); draw(city.big, '#b9c7db', 6); } else { draw(city.big, c.glow, 13); draw(city.big, c.glow, 6); }
    draw(city.small, c.small, day ? 1.2 : .9); draw(city.mid, c.mid, day ? 2.6 : 1.2); draw(city.big, c.big, day ? 4.2 : 1.7); draw(city.run, c.run, day ? 7 : 4);
  };
  const spot = (r: Road, s: number, from: number): [number, number, number] => {
    let i = Math.min(r.far.length - 1, Math.max(1, from)); while (i < r.far.length - 1 && r.far[i] < s) i++; while (i > 1 && r.far[i - 1] > s) i--;
    const t = (s - r.far[i - 1]) / (r.far[i] - r.far[i - 1] || 1), a = (i - 1) * 2; return [r.at[a] + (r.at[a + 2] - r.at[a]) * t, r.at[a + 1] + (r.at[a + 3] - r.at[a + 1]) * t, i];
  };
  const show = (now: number) => {
    const c = day ? DAY : NIGHT, age = born ? (now - born) / 1500 : 9;
    g.setTransform(1, 0, 0, 1, 0, 0);
    // The first time, the city comes up around the office.
    if (age < 1) { const r = Math.pow(age, 1.7) * Math.hypot(w, h) * dpr; g.clearRect(0, 0, canvas.width, canvas.height); g.save(); g.beginPath(); g.arc(at.x * dpr, at.y * dpr, r, 0, 7); g.clip(); g.drawImage(plate, 0, 0); g.restore(); } else g.drawImage(plate, 0, 0);
    if (calm) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = Math.min(1, Math.max(0, age - .6) * 2);
    for (const q of cars) {
      const [X, Y, i] = spot(q.r, q.s, q.seg); q.seg = i; const x = at.x + X * at.k, y = at.y + Y * at.k; if (x < -4 || y < -4 || x > w + 4 || y > h + 4) continue;
      g.fillStyle = q.v > 0 ? c.go : c.back; if (!day) { g.globalAlpha *= .22; g.beginPath(); g.arc(x, y, 4.6, 0, 7); g.fill(); g.globalAlpha /= .22; }
      g.beginPath(); g.arc(x, y, day ? 2.1 : 1.35, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
    if (!runway) return;
    // Every eighteen seconds something takes off.
    const t = ((now / 1000) % 18) / 7; if (t > 1) return;
    const [x0, y0, x1, y1] = [runway.at[0], runway.at[1], runway.at[runway.at.length - 2], runway.at[runway.at.length - 1]], far = t * t * 5.2, X = at.x + (x0 + (x1 - x0) * far) * at.k, Y = at.y + (y0 + (y1 - y0) * far) * at.k, turn = Math.atan2(y1 - y0, x1 - x0), big = 5 + Math.min(1, far / 2) * 6;
    g.save(); g.translate(X, Y); g.rotate(turn); g.globalAlpha = Math.min(1, (1 - t) * 4); g.fillStyle = day ? '#083A85' : '#fff'; g.beginPath();
    for (const [i, [a, b]] of ([[1, 0], [.15, -.12], [-.25, -.95], [-.5, -.95], [-.25, -.1], [-.8, -.08], [-1, -.36], [-1.15, -.36], [-1.02, 0], [-1.15, .36], [-1, .36], [-.8, .08], [-.25, .1], [-.5, .95], [-.25, .95], [.15, .12]] as const).entries()) g[i ? 'lineTo' : 'moveTo'](a * big, b * big);
    g.fill(); g.restore();
  };
  const step = (now: number) => {
    frame = on ? requestAnimationFrame(step) : 0; if (now - last < 15) return; const dt = Math.min(.05, (now - last) / 1000); last = now;
    for (const q of cars) { q.s += q.v * dt * .9; if (q.s > q.r.long) { q.s = q.r.long; q.v = -q.v; } else if (q.s < 0) { q.s = 0; q.v = -q.v; } }
    show(now);
  };
  const size = () => {
    const W = canvas.clientWidth, H = canvas.clientHeight; if (!W || !H) return; w = W; h = H; dpr = Math.min(2, window.devicePixelRatio || 1); at = look(w, h);
    for (const c of [canvas, plate]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); } paint(); show(performance.now());
  };
  return {
    size, day(x) { if (x !== day) { day = x; paint(); show(performance.now()); } },
    run(x) { if (x && !born && !calm) born = performance.now(); if (x === on || calm) return; on = x; if (x) { last = performance.now(); frame = requestAnimationFrame(step); } else cancelAnimationFrame(frame); },
    end() { on = false; cancelAnimationFrame(frame); },
  };
}
