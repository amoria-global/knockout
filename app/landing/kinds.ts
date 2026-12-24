/** The kinds of event the page shows, each with one film and one still in public/landing. Where they come from: docs/landing/ASSETS.md. */
export const KINDS = ['wedding', 'graduation', 'concert', 'sport', 'conference', 'birthday', 'choir'] as const;
export type Kind = (typeof KINDS)[number];
export const film = (k: Kind) => `/landing/ev-${k}.mp4`;
export const still = (k: Kind) => `/landing/ev-${k}.webp`;
