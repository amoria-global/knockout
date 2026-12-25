/** The kinds of event the page shows, each with one film and one still in public/landing. Where they come from: docs/landing/ASSETS.md. */
export const KINDS = ['wedding', 'graduation', 'concert', 'sport', 'conference', 'birthday', 'choir'] as const;
export type Kind = (typeof KINDS)[number];
export const film = (k: Kind) => `/landing/ev-${k}.mp4`;
export const still = (k: Kind) => `/landing/ev-${k}.webp`;
/** The player has its own clips for the two events it opens with, so the same people are not met twice on the way down the page. */
export const player = (k: Kind) => `/landing/${k === 'wedding' || k === 'concert' ? 'lv' : 'ev'}-${k}`;
