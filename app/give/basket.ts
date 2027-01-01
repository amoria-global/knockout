import {
  ACESFilmicToneMapping, CanvasTexture, CapsuleGeometry, Color, CylinderGeometry, DirectionalLight, Euler, Group, HemisphereLight, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry,
  Quaternion, Scene, TorusGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { PATTERNS } from './patterns';

/**
 * An agaseke, the lidded basket in which gifts are carried in Rwanda, made as it is really made: one long coil of grass, wrapped stitch by
 * stitch in sisal, laid round upon round. So it can be half done. Every stitch is one copy of the same small shape, and weaving only
 * means showing more of them, which costs a phone nothing. Shape of body and lid after the one in public/give/offer.webp.
 */
export interface Basket { /** How much of it is woven: 0 is the foot, 1 the whole body. */ weave(to: number): void; purpose(i: number): void; /** Puts the lid on, or takes it off. */ lid(on: boolean): void; turn(by: number): void; size(): void; run(on: boolean): void; still(): void; end(): void }
const COIL = .052, LAY = COIL * 1.72, STEP = .047;

interface Stitch { p: Vector3; q: Quaternion; /** Its round, below 0 in the foot. */ r: number; a: number }
/** Lays a coil along rounds of a given width and height, one stitch after the other. */
function lay(at: (round: number) => [number, number], from: number, to: number, first: number): Stitch[] {
  const out: Stitch[] = [], m = new Matrix4(), x = new Vector3(), z = new Vector3(); let t = from;
  while (t < to) {
    const [w, h] = at(t), a = t * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), [w2, h2] = at(t + .01);
    const tan = new Vector3(-s * w * 2 * Math.PI + (c * (w2 - w)) / .01, (h2 - h) / .01, c * w * 2 * Math.PI + (s * (w2 - w)) / .01).normalize();
    x.set(c, 0, s); z.crossVectors(x, tan).normalize(); x.crossVectors(tan, z); m.makeBasis(x, tan, z);
    out.push({ p: new Vector3(c * w, h, s * w), q: new Quaternion().setFromRotationMatrix(m), r: Math.floor(t) + first, a: ((t % 1) + 1) % 1 });
    t += STEP / Math.max(.05, 2 * Math.PI * w);
  }
  return out;
}
const FOOT = .7, WALL = 19, footRounds = FOOT / LAY;
const body = (t: number): [number, number] => {
  if (t < footRounds) return [Math.max(.012, t * LAY), 0];
  const u = (t - footRounds) / WALL; return [FOOT + .27 * Math.pow(u, .8), (t - footRounds) * LAY * .985];
};
const HIGH = WALL * LAY * .985, BRIM = 1.1, LIDS = 25;
/** The lid from its tip down: a steep cone that opens into a flat brim. */
const cap = (t: number): [number, number] => { const u = t / LIDS, w = .05 + (BRIM - .05) * (.52 * u + .48 * Math.pow(u, 2.5)); return [w, 1.42 * Math.pow(1 - u, 1.25) + .02]; };

export function buildBasket(canvas: HTMLCanvasElement, first: number, onTurn?: () => void): Basket | null {
  let gl: WebGLRenderer;
  try { gl = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' }); } catch { return null; }
  gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = 1.16;
  const scene = new Scene(), cam = new PerspectiveCamera(28, 1, .1, 40), all = new Group(); scene.add(all);
  const key = new DirectionalLight(0xfff0d8, 3.1); key.position.set(-3.2, 5, 4.2); const rim = new DirectionalLight(0xff7fc0, 1.5); rim.position.set(4.5, 1.5, -3.5); scene.add(key, rim, new HemisphereLight(0xcfdcff, 0x5b4630, 1.25));

  // One stitch: a few threads lying side by side around the coil.
  const shape = new LatheGeometry([[COIL * .9, -.5], [COIL, -.34], [COIL * .955, -.17], [COIL * 1.02, 0], [COIL * .955, .17], [COIL, .34], [COIL * .9, .5]].map(([r, y]) => new Vector2(r, y * STEP * 1.05)), 9);
  const sisal = new MeshStandardMaterial({ roughness: .62, metalness: 0 });
  const stitches = lay(body, .22, footRounds + WALL, -Math.ceil(footRounds)), tops = lay(cap, 0, LIDS, 0).map((s) => ({ ...s, r: LIDS - s.r }));
  const one = new Matrix4(), same = new Vector3(1, 1, 1), tint = new Color(), threads = PATTERNS.map((p) => p.threads.map((t) => new Color(t)));
  const build = (list: Stitch[]) => { const m = new InstancedMesh(shape, sisal, list.length); list.forEach((s, i) => { const k = Math.min(1, .25 + (list.length - i) / 16); m.setMatrixAt(i, one.compose(s.p.clone().multiply(new Vector3(1 - (1 - k) * .035, 1, 1 - (1 - k) * .035)), s.q, same.set(k, 1, k))); m.setColorAt(i, tint.set('#e9d8b2')); }); m.frustumCulled = false; return m; };
  const wall = build(stitches), top = build(tops), lidded = new Group(); lidded.add(top); all.add(wall, lidded); 
  const loop = new Mesh(new TorusGeometry(.085, .018, 8, 26), new MeshStandardMaterial({ color: '#c9a45c', roughness: .8 })); loop.position.y = 1.55; lidded.add(loop);

  // The grass that waits to be wrapped, at the end of the coil.
  const straw = new Group(), blade = new CylinderGeometry(.0065, .0025, 1, 4).translate(0, .5, 0), hay = new InstancedMesh(blade, new MeshStandardMaterial({ roughness: .85 }), 46);
  let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 46; i++) { const d = rnd() * .2, w = rnd() * 6.28, e = new Euler(Math.sin(w) * d, 0, Math.cos(w) * d + .06); hay.setMatrixAt(i, one.compose(new Vector3(Math.cos(w) * COIL * .55, 0, Math.sin(w) * COIL * .55), new Quaternion().setFromEuler(e), new Vector3(1, .42 + rnd() * .5, 1))); hay.setColorAt(i, tint.set(['#b9b06a', '#d8c98a', '#98954f', '#c7b873'][i % 4])); }
  hay.frustumCulled = false; straw.add(hay); const knot = new Mesh(new CapsuleGeometry(COIL * .92, .04, 4, 10), new MeshStandardMaterial({ color: '#b9ab66', roughness: .9 })); knot.position.y = .02; straw.add(knot); all.add(straw);

  // Its shadow on the ground.
  const ink = document.createElement('canvas'); ink.width = ink.height = 128; const g = ink.getContext('2d')!, soft = g.createRadialGradient(64, 64, 20, 64, 64, 64); soft.addColorStop(0, 'rgba(8,18,44,.62)'); soft.addColorStop(.45, 'rgba(8,18,44,.3)'); soft.addColorStop(1, 'rgba(8,18,44,0)'); g.fillStyle = soft; g.fillRect(0, 0, 128, 128);
  const shade = new Mesh(new PlaneGeometry(2.8, 2.8), new MeshBasicMaterial({ map: new CanvasTexture(ink), transparent: true, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.position.set(.12, -COIL - .01, -.05); scene.add(shade);

  const base = stitches.findIndex((s) => s.r >= 0), full = stitches.length;
  let n = base, goal = base, dye = full, which = first, turned = .6, speed = .22, hand = 0, on = false, frame = 0, last = 0, shut = 0, shutTo = 0;
  const colour = (from: number, to: number) => { const p = PATTERNS[which], t = threads[which]; for (let i = from; i < to; i++) { const s = stitches[i]; wall.setColorAt(i, s.r < 0 ? t[s.r % 4 === 0 ? 1 : 0] : t[p.at(s.r, s.a)]); } const k = tops.length; for (let i = Math.floor((from / full) * k); i < Math.ceil((to / full) * k); i++) { const s = tops[i]; top.setColorAt(i, t[s.r < 2 ? 1 : p.at(s.r * .8, s.a)]); } wall.instanceColor!.needsUpdate = top.instanceColor!.needsUpdate = true; };
  colour(0, full);

  const place = () => {
    const i = Math.min(full, Math.max(2, Math.round(n))); wall.count = i; const s = stitches[i - 1], done = i >= full - 2;
    straw.visible = !done && shut < .6; straw.position.copy(s.p); straw.quaternion.copy(s.q);
    const e = shut < .5 ? 2 * shut * shut : 1 - Math.pow(-2 * shut + 2, 2) / 2, high = (i > base ? s.p.y : 0) + COIL;
    lidded.visible = shut > .01; lidded.position.set((1 - e) * 1.1, high + (1 - e) * 2.6, 0); lidded.rotation.z = (1 - e) * -.5; lidded.rotation.y = (1 - e) * 1.6;
    all.rotation.y = -turned;
  };
  // The view steps back when the lid comes, so that the whole basket stays in the picture.
  let wide = 1;
  const look = () => { const e = shut * shut * (3 - 2 * shut), up = Math.max(.45, wall.count > base ? stitches[wall.count - 1].p.y : 0), tall = up + (1.75 - up * .05) * e, far = (4.9 + tall * 1.15) * wide, mid = tall * .5 + .02 - .12 * e; cam.position.set(0, mid + far * (.5 - .2 * e), far * .88); cam.lookAt(0, mid, 0); };
  const draw = () => { place(); look(); gl.render(scene, cam); };
  const step = (now: number) => {
    frame = on ? requestAnimationFrame(step) : 0; const dt = Math.min(.04, (now - last) / 1000 || .016); last = now;
    const gap = goal - n; if (Math.abs(gap) > .5) { const v = Math.sign(gap) * Math.max(60, Math.abs(gap) * 2.3) * dt; n = Math.abs(v) > Math.abs(gap) ? goal : n + v; }
    if (dye < full) { const to = Math.min(full, dye + Math.ceil(full * dt * 1.5)); colour(dye, to); dye = to; }
    shut += Math.max(-dt * 1.1, Math.min(dt * .75, shutTo - shut));
    hand *= Math.pow(.06, dt); turned += (speed + hand + (Math.abs(gap) > 4 ? .9 : 0)) * dt; onTurn?.(); draw();
  };
  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; gl.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); gl.setSize(w, h, false); cam.aspect = w / h;
    wide = Math.max(1, 1.0 / cam.aspect); cam.updateProjectionMatrix(); draw();
  };
  size();
  return {
    weave(x) { goal = Math.round(base + (full - base) * Math.min(1, Math.max(0, x))); if (!on) { n = goal; draw(); } },
    purpose(i) { if (i === which) return; which = i; dye = 0; if (!on) { colour(0, full); dye = full; draw(); } },
    lid(x) { shutTo = x ? 1 : 0; if (!on) { shut = shutTo; draw(); } },
    turn(by) { hand = Math.max(-7, Math.min(7, hand + by)); if (!on) { turned += by * .1; draw(); } },
    size, run(x) { if (x === on) return; on = x; if (x) { last = performance.now(); frame = requestAnimationFrame(step); } else cancelAnimationFrame(frame); },
    still() { speed = 0; draw(); },
    end() { on = false; cancelAnimationFrame(frame); scene.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshStandardMaterial).dispose(); } }); gl.dispose(); },
  };
}
