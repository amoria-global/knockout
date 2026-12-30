/**
 * The colours of a video wish. Every look was judged on dark and on light skin: warmth goes into the light, never into the shadows alone, so a
 * dark face keeps its glow and does not turn grey or orange. Numbers only, so that the drawing (gl.ts) is one program for all of them.
 */
type RGB = [number, number, number];
export interface Look {
  id: string;
  light?: number; contrast?: number; colour?: number; warm?: number; tint?: number; fade?: number; edge?: number; grain?: number; glow?: number; leak?: number; mono?: number; prism?: number;
  /** What the dark and the light parts lean to; .5 is no change. */ dark?: RGB; bright?: RGB; soft?: number; duo?: number;
}
export const LOOKS: Look[] = [
  { id: 'real' },
  { id: 'golden', light: .1, contrast: 1.06, colour: 1.12, warm: .55, glow: .22, leak: .35, edge: .22, dark: [.53, .49, .47], bright: [.6, .53, .42], soft: .2 },
  { id: 'velvet', light: -.02, contrast: 1.2, colour: 1.08, warm: .22, edge: .5, dark: [.52, .46, .5], bright: [.55, .51, .47], soft: .25 },
  { id: 'rose', light: .12, contrast: 1.02, colour: 1.05, tint: .16, glow: .3, edge: .14, dark: [.53, .47, .52], bright: [.58, .5, .54], soft: .4 },
  { id: 'cinema', light: .02, contrast: 1.18, colour: 1.06, edge: .36, grain: .2, dark: [.42, .5, .56], bright: [.58, .52, .43] },
  { id: 'dream', light: .12, contrast: .94, colour: 1.04, warm: .14, glow: .75, fade: .22, bright: [.55, .51, .54], soft: .5 },
  { id: 'night', light: .02, contrast: 1.16, colour: 1.18, edge: .42, prism: .25, leak: .2, dark: [.44, .46, .64], bright: [.6, .47, .56] },
  { id: 'film', light: .05, contrast: 1.05, colour: .92, warm: .2, fade: .55, grain: .55, edge: .28, leak: .18, dark: [.48, .52, .52], bright: [.56, .52, .45] },
  { id: 'silver', light: .06, contrast: 1.24, mono: 1, grain: .35, edge: .4, soft: .15 },
  { id: 'sepia', light: .06, contrast: 1.08, mono: 1, fade: .3, grain: .5, edge: .5, dark: [.6, .5, .4], bright: [.6, .53, .42] },
  { id: 'fresh', light: .16, contrast: 1.06, colour: 1.2, warm: -.12, bright: [.49, .52, .54], soft: .2 },
  { id: 'disco', light: .04, contrast: 1.12, colour: 1.35, prism: 1, leak: 1, glow: .35, dark: [.46, .44, .6], bright: [.57, .49, .57] },
  { id: 'poster', light: .1, contrast: 1.2, duo: .92, dark: [.02, .1, .36], bright: [1, .74, .86], grain: .2 },
];
export const SIZE = 20;
const HALF: RGB = [.5, .5, .5];
/** The look as the row of numbers the program reads. `by` is how much of it: 0 leaves the camera as it is. */
export function row(look: Look, by = 1): number[] {
  const k = (v: number | undefined, none = 0) => none + ((v ?? none) - none) * by, d = look.dark ?? HALF, b = look.bright ?? HALF;
  const tone = (c: RGB) => (look.duo ? c : c.map((v) => .5 + (v - .5) * by));
  return [k(look.light), k(look.contrast, 1), k(look.colour, 1), k(look.warm), k(look.tint), k(look.fade), k(look.edge), k(look.grain), k(look.glow), k(look.leak), k(look.mono), k(look.prism), ...tone(d), ...tone(b), k(look.soft), k(look.duo)];
}

export const FACES = ['none', 'glow', 'crown', 'roses', 'hearts', 'butterfly', 'smile', 'kiss', 'party', 'cap', 'eyes'] as const;
export const PLACES = ['none', 'blur', 'event', 'gala', 'stars', 'light'] as const;
export const AIRS = ['none', 'petals', 'love', 'confetti', 'fireflies', 'snow'] as const;
export const CARDS = ['none', 'letter', 'film', 'lights', 'garden', 'cinema'] as const;
export type Face = (typeof FACES)[number]; export type Place = (typeof PLACES)[number]; export type Air = (typeof AIRS)[number]; export type Card = (typeof CARDS)[number];
/** What needs the face tracker or the cut-out, which are only fetched when one of these is chosen. */
export const needsFace = (f: Face) => f !== 'none';
export const needsCut = (p: Place) => p !== 'none';
