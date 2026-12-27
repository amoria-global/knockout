/** The pictures of this page. No other page uses them, and it uses nobody else's. Where they come from: docs/landing/ASSETS.md. */
const at = (name: string) => `/find-photos/${name}.webp`;

/** Who looks into the mirror until you do: the middle of the face, 0 to 1 of the picture, and half its width. */
export const GUESTS = [
  { src: at('m6569952'), x: 0.49, y: 0.44, half: 0.27 },
  { src: at('m11544207'), x: 0.58, y: 0.42, half: 0.28 },
  { src: at('m19387982'), x: 0.48, y: 0.23, half: 0.16 },
  { src: at('m36405505'), x: 0.56, y: 0.47, half: 0.32 },
];
/** The wall behind the mirror, column by column: weddings, festivals, graduations and parties. */
export const COLUMNS = [
  ['w34521459', 'w28792978', 'w21674913', 'w32005355', 'w13618970'],
  ['w29713178', 'w19643238', 'w41165884', 'w27060723', 'w37967337'],
  ['w2074911', 'w31775411', 'w30049859', 'w31733150', 'w34060932'],
  ['w20419257', 'w6450169', 'w32268384', 'w19579986', 'w20447732'],
].map((column) => column.map(at));
export const CLAIM = ['w27060723', 'w2074911', 'w29713178', 'w34521459', 'w28792978'].map(at);
export const NOBODY = ['n31524909', 'n20359964', 'n40036471'].map(at);
