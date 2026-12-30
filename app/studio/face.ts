import type { Face } from './looks';

export interface Point { x: number; y: number; z: number }
/** A face in the picture, in pixels of the video. `turn` is to the side, `lean` over the shoulder, `nod` up and down, all in radians. */
export interface Head { x: number; y: number; half: number; turn: number; lean: number; nod: number; top: Point; eyes: [Point, Point]; mouth: Point; pts: Point[]; smile: number; open: number; kiss: number; /** 1 is closed: the eye on the left of the picture, then the right one. */ blink: [number, number] }

const LIPS = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146], INNER = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95];
const LIDS = [[33, 246, 161, 160, 159, 158, 157, 173, 133], [263, 466, 388, 387, 386, 385, 384, 398, 362]];

export function headOf(raw: Point[], shapes: Record<string, number>, w: number, h: number): Head {
  const pts = raw.map((p) => ({ x: p.x * w, y: p.y * h, z: p.z * w })), l = pts[234], r = pts[454], top = pts[10], chin = pts[152], mid = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 });
  const dx = r.x - l.x, dy = r.y - l.y, dz = r.z - l.z, c = mid(l, r);
  return { x: c.x, y: c.y, half: Math.hypot(dx, dy, dz) / 2, turn: Math.atan2(dz, Math.hypot(dx, dy)), lean: Math.atan2(dy, dx), nod: Math.atan2(chin.z - top.z, Math.hypot(chin.x - top.x, chin.y - top.y)), top, eyes: [mid(pts[33], pts[133]), mid(pts[362], pts[263])], mouth: mid(pts[13], pts[14]), pts,
    smile: ((shapes.mouthSmileLeft ?? 0) + (shapes.mouthSmileRight ?? 0)) / 2, open: shapes.jawOpen ?? 0, kiss: shapes.mouthPucker ?? 0, blink: [shapes.eyeBlinkRight ?? 0, shapes.eyeBlinkLeft ?? 0] };
}

/** Follows the new place of a face without shaking: still faces are held, quick ones are followed at once. */
export function follow(was: Head | undefined, now: Head): Head {
  if (!was || Math.hypot(was.x - now.x, was.y - now.y) > now.half * 1.5) return now;
  const move = Math.hypot(was.x - now.x, was.y - now.y) / now.half, k = Math.min(1, .4 + move * 16), mix = (a: number, b: number) => a + (b - a) * k, at = (a: Point, b: Point) => ({ x: mix(a.x, b.x), y: mix(a.y, b.y), z: mix(a.z, b.z) }), slow = (a: number, b: number) => a + (b - a) * .4;
  return { ...now, x: mix(was.x, now.x), y: mix(was.y, now.y), half: slow(was.half, now.half), turn: slow(was.turn, now.turn), lean: slow(was.lean, now.lean), nod: slow(was.nod, now.nod), top: at(was.top, now.top), eyes: [at(was.eyes[0], now.eyes[0]), at(was.eyes[1], now.eyes[1])], mouth: at(was.mouth, now.mouth), pts: now.pts.map((p, i) => at(was.pts[i], p)) };
}

/** The things to wear. Each is one picture of seventeen views, five degrees apart, made in 3D. What flies has nine: a wing beat, or one turn. */
export const PROPS = ['crown', 'roses', 'hearts', 'cap', 'party', 'butterfly', 'heart', 'petal'] as const;
export type Prop = (typeof PROPS)[number];
const store = new Map<Prop, HTMLImageElement>();
export function prop(name: Prop): HTMLImageElement {
  let i = store.get(name);
  if (!i) { i = new Image(); i.decoding = 'async'; i.src = `/studio/props/${name}.webp`; store.set(name, i); }
  return i;
}
/** One view of a thing, with its middle at 0, 0. `at` is the number of the view; two views are never mixed, that would show every edge twice. */
export function view(g: CanvasRenderingContext2D, name: Prop, at: number, size: number, loop = false) {
  const i = prop(name); if (!i.complete || !i.naturalWidth) return;
  const s = i.naturalHeight, n = Math.round(i.naturalWidth / s), k = Math.round(at), a = loop ? ((k % n) + n) % n : Math.max(0, Math.min(n - 1, k));
  g.drawImage(i, a * s, 0, s, s, -size / 2, -size / 2, size, size);
}
/** The view for a head turned this far. */
const facing = (turn: number) => 8 + (turn * 180) / Math.PI / 5;
/** How the pictures were taken: 3.23 units are in one cell, and half a head is .97 of them. */
const CELL = 3.23 / .97, UNIT = 1 / .97;

function wear(g: CanvasRenderingContext2D, name: Prop, h: Head, up: number, k = 1) {
  g.save(); g.translate(h.x, h.y); g.rotate(h.lean); g.translate(Math.sin(h.turn) * h.half * .1, -up * h.half * Math.cos(h.nod * .6)); g.scale(1, 1 + Math.min(.12, Math.abs(h.nod) * .15));
  view(g, name, facing(h.turn), CELL * h.half * k); g.restore();
}
const path = (g: CanvasRenderingContext2D, h: Head, ring: number[]) => ring.forEach((i, n) => (n ? g.lineTo(h.pts[i].x, h.pts[i].y) : g.moveTo(h.pts[i].x, h.pts[i].y)));

/** Lips and lines are painted on a small sheet and laid on larger, which gives them the soft edge of real colour. */
let sheet: HTMLCanvasElement | null = null;
const SOFT = .3;
/**
 * Lips, cheeks, a line along the lashes and a little light on the bones. The colours are laid over the skin and never cover it, so they suit
 * every tone. A closed eye gets no line, because the lashes then lie on the cheek.
 */
function glow(g: CanvasRenderingContext2D, h: Head) {
  const w = Math.ceil(h.half * 3.4 * SOFT), x0 = h.x - w / SOFT / 2, y0 = h.y - w / SOFT / 2;
  sheet ??= document.createElement('canvas'); if (sheet.width < w) sheet.width = sheet.height = w;
  const s = sheet.getContext('2d'); if (!s) return;
  const lay = (mode: GlobalCompositeOperation, by: number, paint: () => void) => { s.setTransform(1, 0, 0, 1, 0, 0); s.clearRect(0, 0, sheet!.width, sheet!.height); s.setTransform(SOFT, 0, 0, SOFT, -x0 * SOFT, -y0 * SOFT); paint(); g.save(); g.globalCompositeOperation = mode; g.globalAlpha = by; g.imageSmoothingQuality = 'high'; g.drawImage(sheet!, 0, 0, w, w, x0, y0, w / SOFT, w / SOFT); g.restore(); };
  const lips = (c: string) => () => { s.beginPath(); path(s, h, LIPS); s.closePath(); path(s, h, INNER); s.closePath(); s.fillStyle = c; s.fill('evenodd'); };
  lay('multiply', .4, lips('#d8406f')); lay('screen', .16, lips('#c01850'));
  g.save(); g.globalCompositeOperation = 'soft-light';
  const spot = (i: number, r: number, c: string) => { const p = h.pts[i], f = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); f.addColorStop(0, `rgba(${c})`); f.addColorStop(1, `rgba(${c.replace(/[^,]+$/, '0')})`); g.fillStyle = f; g.fillRect(p.x - r, p.y - r, r * 2, r * 2); };
  for (const i of [50, 280]) spot(i, h.half * .46, '255, 80, 120, .46');
  for (const i of [117, 346, 9, 197]) spot(i, h.half * .22, '255, 246, 230, .55');
  g.restore();
  lay('multiply', .72, () => { s.strokeStyle = '#1a0c10'; s.lineCap = s.lineJoin = 'round'; LIDS.forEach((lid, n) => {
    if (h.blink[n] > .45) return; const out = h.pts[lid[0]], e = h.eyes[n], dx = out.x - e.x, dy = out.y - e.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    s.lineWidth = h.half * .021; s.beginPath(); s.moveTo(out.x + ux * h.half * .075 + uy * h.half * .05 * (n ? 1 : -1), out.y + uy * h.half * .075 - h.half * .05); lid.forEach((i) => s.lineTo(h.pts[i].x, h.pts[i].y - h.half * .006)); s.stroke();
  }); });
}

/** Draws what one head wears. `now` in seconds. */
export function dress(g: CanvasRenderingContext2D, face: Face, h: Head, now: number) {
  if (face === 'crown') wear(g, 'crown', h, .62 * UNIT + .74); else if (face === 'roses') { glow(g, h); wear(g, 'roses', h, .62 * UNIT + .52, 1.02); } else if (face === 'cap') wear(g, 'cap', h, .62 * UNIT + .7, 1.06); else if (face === 'party') wear(g, 'party', h, .62 * UNIT + .56, 1.08);
  else if (face === 'hearts') { const e = { x: (h.eyes[0].x + h.eyes[1].x) / 2, y: (h.eyes[0].y + h.eyes[1].y) / 2 }; g.save(); g.translate(e.x - Math.sin(h.turn) * h.half * .74, e.y); g.rotate(h.lean); view(g, 'hearts', facing(h.turn), CELL * h.half * .87); g.restore(); }
  else if (face === 'glow' || face === 'eyes') glow(g, h);
  else if (face === 'butterfly') {
    glow(g, h);
    // three sit in the hair and open their wings now and then, four fly over the head
    for (const [i, up, turn] of [[67, .34, -.5], [338, .2, .55], [10, .5, .1]] as const) { const p = h.pts[i]; g.save(); g.translate(p.x, p.y); g.rotate(h.lean); g.translate(0, -h.half * up); g.rotate(turn); view(g, 'butterfly', now * 3 + i, h.half * (i === 10 ? .44 : .6), true); g.restore(); }
    for (let i = 0; i < 4; i++) { const a = -Math.PI * (.5 + .62 * Math.sin(now * (.33 + i * .05) + i * 1.7)), r = h.half * (1.55 + .3 * Math.sin(now * .8 + i * 2)); g.save(); g.translate(h.x + Math.cos(a) * r, h.y - h.half * .35 + Math.sin(a) * r * 1.05 + Math.sin(now * 3 + i) * h.half * .06); g.rotate(Math.sin(now * 1.6 + i * 2) * .45); view(g, 'butterfly', now * 16 + i * 2, h.half * (.36 + i * .06), true); g.restore(); }
  }
}

/** For the larger eyes, as shares of the picture: both eyes, then how far around them. */
export const eyesOf = (h: Head, w: number, ht: number) => [h.eyes[0].x / w, h.eyes[0].y / ht, h.eyes[1].x / w, h.eyes[1].y / ht, (h.half * .62) / ht];
