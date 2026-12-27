import type { Locale } from '../../i18n';
import enMessages from '../../messages/en.json';

export type Messages = typeof enMessages;
export type Dictionary = typeof import('./domDictionary');

/**
 * Only English is sent with every page. All five languages and the dictionary used to be, about 145 KB compressed, and a phone had to
 * read them before the page could answer a touch.
 */
const FILES: Record<Exclude<Locale, 'en'>, () => Promise<{ default: unknown }>> = {
  fr: () => import('../../messages/fr.json'),
  es: () => import('../../messages/es.json'),
  rw: () => import('../../messages/rw.json'),
  sw: () => import('../../messages/sw.json'),
};
const ready: Partial<Record<Locale, Messages>> = { en: enMessages };
const coming: Partial<Record<Locale, Promise<Messages>>> = {};
let dictionary: Promise<Dictionary> | undefined;

export const messagesNow = (locale: Locale): Messages | undefined => ready[locale];
/** The same promise every time, so a component may wait for it with use(). A failed one is forgotten and can be asked for again. */
export function loadMessages(locale: Locale): Promise<Messages> {
  if (locale === 'en') return Promise.resolve(enMessages);
  return (coming[locale] ??= FILES[locale]().then((m) => (ready[locale] = m.default as Messages), (e) => { delete coming[locale]; throw e; }));
}
export function loadDictionary(): Promise<Dictionary> {
  return (dictionary ??= import('./domDictionary').catch((e) => { dictionary = undefined; throw e; }));
}
