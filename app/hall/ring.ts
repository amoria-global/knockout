import {
  ACESFilmicToneMapping, BufferGeometry, CanvasTexture, DirectionalLight, Float32BufferAttribute, Group, LatheGeometry, Mesh, MeshStandardMaterial, PerspectiveCamera,
  PMREMGenerator, RepeatWrapping, Scene, SphereGeometry, SplineCurve, TorusGeometry, Vector2, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * An umudende: a necklace of iron with small bells, in even numbers, that warriors of old Rwanda received for bravery. This is our own
 * impression of one. It hangs from a peg, swings when it is pulled, and each bell swings on its own a little later.
 */
export interface Ring { push(by: number): void; hold(angle: number | null): void; size(): void; run(on: boolean): void; still(): void; end(): void }
const BELLS = [-58, -35, -12, 12, 35, 58], R = 1.42;

/** Iron that was hammered and worn: light and dark spots, drawn once. */
function worn(): CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!; g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, 256, 256);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 1500; i++) { const v = Math.round(70 + rnd() * 170), r = 1 + rnd() * 9; g.fillStyle = `rgba(${v},${v},${v},.22)`; g.beginPath(); g.ellipse(rnd() * 256, rnd() * 256, r, r * (.4 + rnd()), rnd() * 3, 0, 7); g.fill(); }
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(5, 2); return t;
}

/** A square bar of iron, twisted while it was hot and bent into a ring. No smith makes it twice as thick everywhere, so it is not even. */
function twisted(): BufferGeometry {
  const N = 620, M = 16, pos: number[] = [], uv: number[] = [], index: number[] = [];
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * Math.PI * 2, thick = .073 * (1 + .07 * Math.sin(u * 7 + 1) + .05 * Math.sin(u * 19)), turn = u * 23, plain = Math.min(1, Math.max(0, (Math.abs(Math.sin((u - Math.PI / 2) / 2)) - .12) * 6));
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), sq = 1 / Math.pow(Math.pow(Math.abs(c), 5) + Math.pow(Math.abs(s), 5), 1 / 5);
      const r = thick * (1 + (sq * .92 - 1) * plain), b = a + turn, out = R + Math.cos(b) * r;
      pos.push(Math.cos(u) * out, Math.sin(u) * out, Math.sin(b) * r); uv.push(i / N * 9, j / M);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const k = i * (M + 1) + j; index.push(k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals(); return g;
}

export function buildRing(canvas: HTMLCanvasElement, onSwing?: (speed: number) => void): Ring | null {
  let gl: WebGLRenderer;
  try { gl = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' }); } catch { return null; }
  gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = 1.3;
  const scene = new Scene(), cam = new PerspectiveCamera(30, 1, .1, 30), mapper = new PMREMGenerator(gl), room = mapper.fromScene(new RoomEnvironment(), .04).texture;
  cam.position.set(0, -1.66, 9.5); cam.lookAt(0, -1.66, 0);
  scene.environment = room; scene.environmentIntensity = .75;
  const key = new DirectionalLight(0xffe6c4, 2.6); key.position.set(-3, 3, 4); const rim = new DirectionalLight(0xff5fb0, 1.1); rim.position.set(4, -1, -2); scene.add(key, rim);
  const spots = worn(), iron = new MeshStandardMaterial({ color: 0x6b645d, metalness: .92, roughness: .95, roughnessMap: spots, bumpMap: spots, bumpScale: 3.2 });
  const bright = new MeshStandardMaterial({ color: 0x7d7062, metalness: .94, roughness: .84, roughnessMap: spots, bumpMap: spots, bumpScale: 3.6 });

  const hang = new Group(), ring = new Mesh(twisted(), iron); ring.position.y = -R; hang.add(ring); scene.add(hang);
  const peg = new Mesh(new SphereGeometry(.1, 24, 16), bright); peg.scale.set(1, 1, 1.7); peg.position.set(0, .02, .02); scene.add(peg);
  // A bell from its outline, turned around its middle.
  const line = [[.012, 0], [.075, -.008], [.128, -.045], [.153, -.12], [.166, -.23], [.186, -.33], [.216, -.415], [.206, -.424], [.174, -.33], [.15, -.23], [.134, -.12]].map(([x, y]) => new Vector2(x, y));
  const shape = new LatheGeometry(new SplineCurve(line).getPoints(46).reverse(), 48), eye = new TorusGeometry(.062, .017, 10, 28), tongue = new SphereGeometry(.05, 16, 12);
  const bells = BELLS.map((d) => {
    const a = ((d - 90) * Math.PI) / 180, g = new Group(), swing = new Group();
    g.position.set(Math.cos(a) * R, -R + Math.sin(a) * R, 0);
    const loop = new Mesh(eye, iron); loop.position.y = -.075; loop.rotation.y = Math.PI / 2;
    const body = new Mesh(shape, bright); body.position.y = -.13;
    const drop = new Mesh(tongue, iron); drop.position.y = -.13 - .37;
    swing.add(loop, body, drop); swing.scale.setScalar(1.18); g.add(swing); hang.add(g);
    return { swing, drop, a: 0, v: 0, own: .82 + ((d * d) % 17) / 60 };
  });

  let a = 0, v = 0, held: number | null = null, on = false, frame = 0, last = 0;
  const draw = () => gl.render(scene, cam);
  const step = (now: number) => {
    frame = 0;
    const dt = Math.min(.034, (now - last) / 1000 || .016); last = now;
    const was = v;
    if (held === null) { v += (-7.2 * Math.sin(a) - .42 * v) * dt; a = Math.max(-.62, Math.min(.62, a + v * dt)); } else { const to = (held - a) * 14; v += (to - v) * Math.min(1, dt * 16); a += v * dt; }
    const jerk = (v - was) / dt;
    hang.rotation.z = a; hang.rotation.y = a * .5;
    let quick = 0;
    for (const b of bells) {
      // A bell wants to hang straight down, whatever the ring does.
      b.v += (-26 * b.own * Math.sin(b.a + a) - 1.7 * b.v - jerk * .24) * dt; b.a += b.v * dt; b.a = Math.max(-1.1, Math.min(1.1, b.a));
      b.swing.rotation.z = b.a; b.drop.position.x = Math.max(-.11, Math.min(.11, -b.v * .035)); quick = Math.max(quick, Math.abs(b.v));
    }
    onSwing?.(quick); draw();
    if (on && (held !== null || Math.abs(a) + Math.abs(v) + quick > .0025)) frame = requestAnimationFrame(step); else last = 0;
  };
  const wake = () => { if (!frame && on) { last = performance.now(); frame = requestAnimationFrame(step); } };
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; gl.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); gl.setSize(w, h, false); cam.aspect = w / h; cam.position.z = 9.5 * Math.max(1, .86 / cam.aspect); cam.updateProjectionMatrix(); draw(); };
  size();
  return {
    push(by) { v += by; for (const b of bells) b.v += by * (1.2 + b.own); wake(); },
    hold(x) { held = x; wake(); },
    size,
    run(x) { on = x; if (x) wake(); else if (frame) { cancelAnimationFrame(frame); frame = 0; } },
    still() { a = v = 0; hang.rotation.set(0, 0, 0); draw(); },
    end() { if (frame) cancelAnimationFrame(frame); scene.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); }); iron.dispose(); bright.dispose(); spots.dispose(); room.dispose(); mapper.dispose(); gl.dispose(); },
  };
}

/** The sound of small iron bells, made on the spot. Only ever after somebody pressed. */
let ear: AudioContext | null = null;
export function chime(strong = 1) {
  try {
    ear ??= new AudioContext(); void ear.resume();
    const t0 = ear.currentTime + .01, out = ear.createGain(); out.gain.value = .11 * strong; out.connect(ear.destination);
    [0, .07, .13, .22, .31, .45, .62].forEach((late, i) => {
      const base = [1480, 1720, 1390, 1910, 1560, 1810, 1450][i], t = t0 + late, loud = Math.pow(.8, i);
      ([[1, 1, .9], [2.74, .5, .5], [5.18, .24, .26], [.51, .3, .7]] as const).forEach(([m, g, long]) => {
        const o = ear!.createOscillator(), e = ear!.createGain();
        o.frequency.value = base * m; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g * loud, t + .004); e.gain.exponentialRampToValueAtTime(.0008, t + long);
        o.connect(e); e.connect(out); o.start(t); o.stop(t + long + .05);
      });
    });
  } catch { /* no sound here, the bells still swing */ }
}
