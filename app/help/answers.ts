import type { Topic } from '@/lib/help/paths';
import { en } from './words/en';
import { es } from './words/es';
import { fr } from './words/fr';

/**
 * Every answer of the Help Center, once. The search, the subject pages and the structured data all read it, so an answer can never say one
 * thing here and another there. Each was checked against what the platform does on the first of January 2027. When a rule changes, change it
 * in the three languages; the test asks for the missing ones.
 */
export type Where = 'find' | 'photographers' | 'events' | 'methods' | 'join' | 'reset' | 'remove' | 'app' | 'contact' | 'safety' | 'live';
export type Words = Record<string, [q: string, a: string, /** Other words people type for it. */ also: string]>;
export interface Answer { id: string; topic: Topic; q: string; a: string; also: string; go?: Where }
/** What is the same in every language: the subject, and the page that does it. In the order of how often people need it. */
export const PLACE: [string, Topic, Where?][] = [
  ['find-photos', 'photos', 'find'], ['no-photos', 'photos', 'find'], ['selfie', 'photos', 'safety'], ['album-code', 'photos'], ['ads', 'photos'], ['not-in-photo', 'photos', 'contact'], ['watch', 'photos', 'events'], ['private-live', 'photos'], ['wish', 'photos', 'events'],
  ['book', 'booking', 'photographers'], ['after-booking', 'booking'], ['choose', 'booking', 'photographers'], ['cancel', 'booking'], ['creator-cancels', 'booking'], ['new-date', 'booking'], ['delivery', 'booking'], ['not-happy', 'booking'], ['checked', 'booking'],
  ['paid-nothing', 'payment', 'contact'], ['ways-to-pay', 'payment', 'methods'], ['refund', 'payment'], ['when-pay', 'payment'], ['fees', 'payment'], ['currency', 'payment', 'methods'], ['creator-paid', 'payment'], ['withdraw', 'payment'], ['sell-photos', 'payment'], ['keep-more', 'payment'], ['ticket-money', 'payment'],
  ['password', 'my-account', 'reset'], ['code', 'my-account'], ['become', 'my-account', 'join'], ['account-kind', 'my-account', 'join'], ['languages', 'my-account'], ['app', 'my-account', 'app'], ['delete', 'my-account', 'remove'],
  ['hacked', 'security', 'reset'], ['asks-code', 'security'], ['two-step', 'security'], ['locked', 'security'], ['private-event', 'security'], ['my-data', 'security', 'safety'],
  ['go-live', 'technical-support', 'live'], ['stutter', 'technical-support'], ['black-picture', 'technical-support'], ['page-stuck', 'technical-support', 'contact'], ['upload', 'technical-support'],
];
const list = (w: Words): Answer[] => PLACE.map(([id, topic, go]) => { const [q, a, also] = w[id]; return { id, topic, go, q, a, also }; });
export const ANSWERS = { en: list(en), fr: list(fr), es: list(es) };
