import type { FaceLandmarker, ImageSegmenter } from '@mediapipe/tasks-vision';

/**
 * Finding the face, and cutting the person out of the room. It all happens on the person's own phone; no picture leaves it for this.
 * The program is 9.5 MB. It is kept packed (2.9 MB), fetched only when an effect that needs it is chosen, and then stays on the phone, so the
 * second time it is there at once, also with a slow line. Files: docs/STUDIO.md.
 */
const BASE = '/studio/ai/', STORE = 'studio-ai-1';
const FILES = { run: ['vision.wasm.gz', 2_890_000], face: ['face.task', 3_760_000], cut: ['cut.tflite', 250_000] } as const;
type Part = keyof typeof FILES;

/** 0 to 1 while files come in. */
export type OnLoad = (share: number) => void;

async function bytes(name: string, size: number, tick: (got: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  const url = BASE + name, box = typeof caches === 'undefined' ? null : await caches.open(STORE).catch(() => null), kept = await box?.match(url).catch(() => undefined);
  if (kept) { const all = new Uint8Array(await kept.arrayBuffer()); tick(size); return all; }
  const r = await fetch(url);
  if (!r.ok || !r.body) throw new Error(`${name} ${r.status}`);
  const parts: Uint8Array[] = [], read = r.body.getReader(); let got = 0;
  for (;;) { const { done, value } = await read.read(); if (done) break; parts.push(value); got += value.length; tick(Math.min(got, size)); }
  const all = new Uint8Array(got); let at = 0; for (const p of parts) { all.set(p, at); at += p.length; }
  // No room on the phone is no reason to fail.
  await box?.put(url, new Response(all, { headers: { 'content-type': 'application/octet-stream' } })).catch(() => {});
  tick(size); return all;
}

let runtime: Promise<{ wasmLoaderPath: string; wasmBinaryPath: string }> | null = null;
let face: Promise<FaceLandmarker> | null = null, cut: Promise<ImageSegmenter> | null = null;

async function unpack(packed: Uint8Array<ArrayBuffer>): Promise<Blob> {
  // Some servers and phones unpack a .gz on the way; then the file already starts like a program (00 61 73 6d).
  if (packed[0] === 0) return new Blob([packed], { type: 'application/wasm' });
  const out = await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return new Blob([out], { type: 'application/wasm' });
}

function progress(parts: Part[], on?: OnLoad) {
  const all = parts.reduce((s, p) => s + FILES[p][1], 0), got: Partial<Record<Part, number>> = {};
  return (p: Part) => (n: number) => { got[p] = n; on?.(Object.values(got).reduce((s, v) => s + v, 0) / all); };
}

const load = (tick: (n: number) => void) => (runtime ??= bytes(FILES.run[0], FILES.run[1], tick).then(unpack).then((b) => ({ wasmLoaderPath: BASE + 'vision.js', wasmBinaryPath: URL.createObjectURL(b) })).catch((e) => { runtime = null; throw e; }));

/** Tries the graphics chip first; a phone that cannot do it there does it the slower way. */
async function either<T>(make: (delegate: 'GPU' | 'CPU') => Promise<T>): Promise<T> { try { return await make('GPU'); } catch { return make('CPU'); } }

export function faceFinder(on?: OnLoad): Promise<FaceLandmarker> {
  return (face ??= (async () => {
    const tick = progress(['run', 'face'], on), [vision, files, model] = await Promise.all([import('@mediapipe/tasks-vision'), load(tick('run')), bytes(FILES.face[0], FILES.face[1], tick('face'))]);
    return either((delegate) => vision.FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetBuffer: model.slice(), delegate }, runningMode: 'VIDEO', numFaces: 2, outputFaceBlendshapes: true }));
  })().catch((e) => { face = null; throw e; }));
}

export function cutter(on?: OnLoad): Promise<ImageSegmenter> {
  return (cut ??= (async () => {
    const tick = progress(['run', 'cut'], on), [vision, files, model] = await Promise.all([import('@mediapipe/tasks-vision'), load(tick('run')), bytes(FILES.cut[0], FILES.cut[1], tick('cut'))]);
    return either((delegate) => vision.ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetBuffer: model.slice(), delegate }, runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false }));
  })().catch((e) => { cut = null; throw e; }));
}

/** Whether this phone can do it at all. Without it the looks, the air and the cards still work. */
export const canThink = () => typeof WebAssembly !== 'undefined' && typeof DecompressionStream !== 'undefined';
