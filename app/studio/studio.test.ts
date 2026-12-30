import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hasPicture } from '@/lib/live/video';
import { troubleOf } from './engine';
import { eyesOf, follow, headOf, PROPS, type Point } from './face';
import { AIRS, CARDS, FACES, LOOKS, needsCut, needsFace, PLACES, row, SIZE } from './looks';
import { ALL, studioWords } from './words';

/** The video studio: the numbers behind the pictures, and that everything it offers has a name and a file. */
describe('the looks', () => {
  it('give the program exactly the numbers it reads', () => { for (const l of LOOKS) for (const by of [0, .4, 1]) { expect(row(l, by)).toHaveLength(SIZE); expect(row(l, by).every(Number.isFinite)).toBe(true); } });
  it('at zero are the camera itself, and the first look always is', () => {
    const still = row({ id: 'x' });
    expect(row(LOOKS[0])).toEqual(still);
    for (const l of LOOKS.filter((x) => !x.duo)) expect(row(l, 0), l.id).toEqual(still);
  });
});

describe('the words', () => {
  it('name every look, face, place, ornament and card in three languages', () => {
    for (const w of Object.values(ALL)) {
      for (const l of LOOKS) expect(w.look[l.id], l.id).toBeTruthy();
      for (const f of FACES) expect(w.face[f]).toBeTruthy(); for (const p of PLACES) expect(w.place[p]).toBeTruthy(); for (const a of AIRS) expect(w.air[a]).toBeTruthy(); for (const c of CARDS) expect(w.card[c]).toBeTruthy();
      expect(w.ideas).toHaveLength(ALL.en.ideas.length);
    }
    expect(studioWords('fr-FR').start).toBe('Filmer'); expect(studioWords('rw').start).toBe('Record');
  });
});

describe('the files', () => {
  it('are there, and light enough for a slow line', () => {
    let props = 0;
    for (const p of PROPS) props += statSync(`public/studio/props/${p}.webp`).size;
    expect(props).toBeLessThan(900_000);
    const ai = ['vision.js', 'vision.wasm.gz', 'face.task', 'cut.tflite'].reduce((s, f) => s + statSync(`public/studio/ai/${f}`).size, 0);
    expect(ai).toBeLessThan(7_500_000);
    // The packed program must fit the loader beside it, which comes from the installed package.
    expect(readFileSync('public/studio/ai/vision.js').equals(readFileSync('node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js'))).toBe(true);
  });
  it('only what needs the face or the cut-out asks for the heavy ones', () => { expect(needsFace('none')).toBe(false); expect(needsFace('crown')).toBe(true); expect(needsCut('none')).toBe(false); expect(needsCut('gala')).toBe(true); });
});

describe('a face', () => {
  const face = (turn = 0, dx = 0): Point[] => { const p = Array.from({ length: 478 }, () => ({ x: .5 + dx, y: .5, z: 0 })); p[234] = { x: .3 + dx, y: .5, z: -turn }; p[454] = { x: .7 + dx, y: .5, z: turn }; p[10] = { x: .5 + dx, y: .3, z: 0 }; p[152] = { x: .5 + dx, y: .7, z: 0 }; p[33] = p[133] = { x: .42 + dx, y: .46, z: 0 }; p[362] = p[263] = { x: .58 + dx, y: .46, z: 0 }; return p; };
  it('knows its middle, its size and where it looks', () => {
    const h = headOf(face(), {}, 720, 1280); expect(h.x).toBeCloseTo(360); expect(h.half).toBeCloseTo(144); expect(h.turn).toBeCloseTo(0); expect(headOf(face(.1), {}, 720, 1280).turn).toBeGreaterThan(.4); expect(headOf(face(-.1), {}, 720, 1280).turn).toBeLessThan(-.4);
  });
  it('is held still when it hardly moves, and followed at once when it jumps', () => {
    const a = headOf(face(), {}, 720, 1280), near = headOf(face(0, .002), {}, 720, 1280), far = headOf(face(0, .1), {}, 720, 1280);
    expect(follow(a, near).x - a.x).toBeLessThan(near.x - a.x); expect(follow(a, far).x).toBeCloseTo(far.x); expect(follow(undefined, far)).toBe(far);
  });
  it('gives the eyes as shares of the picture', () => { const e = eyesOf(headOf(face(), {}, 720, 1280), 720, 1280); expect(e[0]).toBeCloseTo(.42); expect(e[2]).toBeCloseTo(.58); expect(e[4]).toBeGreaterThan(0); });
});

it('says in plain words why a camera does not open', () => {
  expect(troubleOf({ name: 'NotAllowedError' })).toBe('denied'); expect(troubleOf({ name: 'NotReadableError' })).toBe('busy'); expect(troubleOf({ name: 'NotFoundError' })).toBe('missing'); expect(troubleOf(new TypeError('x'))).toBe('unsafe');
});

describe('a recording', () => {
  const file = (...parts: string[]) => new Blob([Uint8Array.from(parts.join(''), (c) => c.charCodeAt(0))]);
  it('with the voice alone is noticed, in both kinds of files', async () => {
    expect(await hasPicture(file('\0\0\0$ftypisom', 'moov..hdlr....soun'))).toBe(false);
    expect(await hasPicture(file('\0\0\0$ftypisom', 'moov..hdlr....soun..hdlr....vide'))).toBe(true);
    expect(await hasPicture(file('\x1aE\xdf\xa3', 'webm..A_OPUS'))).toBe(false);
    expect(await hasPicture(file('\x1aE\xdf\xa3', 'webm..A_OPUS..V_VP9'))).toBe(true);
  });
  it('is trusted when its table lies at the end, or cannot be found', async () => {
    const much = 'x'.repeat(400_000);
    expect(await hasPicture(file('\0\0\0$ftypqt  mdat', much, 'moov..soun..vide'))).toBe(true);
    expect(await hasPicture(file('\0\0\0$ftypqt  mdat', much, 'moov..soun'))).toBe(false);
    expect(await hasPicture(file('\0\0\0$ftypqt  mdat', much))).toBe(true);
    expect(await hasPicture(file('something else'))).toBe(true);
    expect(await hasPicture(file())).toBe(false);
  });
});
