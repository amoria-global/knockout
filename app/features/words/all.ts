import { en, type One, type Words } from './en';
import { es } from './es';
import { fr } from './fr';

/** For the server too: the search result is written from the same words. */
export const ALL: Record<'en' | 'fr' | 'es', Words> = { en, fr, es };
export type { One, Words };
