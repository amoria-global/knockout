import type { ActiveLocale } from '@/i18n';
import type { Device, TourId, Who } from './tours';
import { en } from './words/en';
import { es } from './words/es';
import { fr } from './words/fr';

/** What a step says: what to do, what happens then, and, where a phone differs, what it says there instead. */
export type Step = [todo: string, then: string, phone?: string];
export interface TourWords { name: string; /** What stands on the last screen. */ end: string; /** The button that leads to the real page. */ go: string; steps: Step[] }
export interface GuideWords {
  meta: { title: string; description: string; crumb: string };
  title: string; line: string; who: string; by: Record<Who, string>; choose: string;
  count: (n: number, of: number) => string; steps: (n: number) => string; back: string; next: string; play: string; stop: string; again: string;
  press: string; know: string; need: string; bigger: string; smaller: string; screen: (name: string) => string; computer: string; phone: string; device: string; read: string; quiet: string; lost: string; retry: string;
  pretend: string; then: string; written: string; writtenLine: string; show: string; stuck: string; stuckLine: string; help: string; write: string;
  tours: Record<TourId, TourWords>;
}
export const GUIDE_COPY: Record<ActiveLocale, GuideWords> = { en, fr, es };
export { NOTES } from './words/notes';
export const thenOf = (s: Step, d: Device) => (d === 'p' && s[2] ? s[2] : s[1]);
