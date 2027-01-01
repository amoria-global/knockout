import type { ActiveLocale, Locale } from '../../i18n';
import { FEATURE_PATHS } from '../features/list';
import { HELP_PATHS } from '../help/paths';

/**
 * Pages that have an address of their own in French and Spanish: /fr, /es/wedding-photographers-in-kigali. Only pages whose every word is
 * written in all three languages belong here. A page half in English is worse for a search engine than no page.
 */
export const LOCALIZED: readonly string[] = ['/', '/wedding-photographers-in-kigali', '/user/hall-of-fame', '/user/contact_us', '/user/donations', '/user/guide', ...HELP_PATHS, ...FEATURE_PATHS];
export const OTHER = ['fr', 'es'] as const;
export type Other = (typeof OTHER)[number];

const clean = (path: string) => (path.length > 1 ? path.replace(/\/+$/, '') : path) || '/';
export const hasOwnAddress = (bare: string): boolean => LOCALIZED.includes(clean(bare));

/** The language an address says, or null. Only addresses that exist count. */
export function pathLocale(path: string | null | undefined): Other | null {
  const m = /^\/(fr|es)(?=\/|$)/.exec(path ?? '');
  return m && hasOwnAddress(barePath(path!)) ? (m[1] as Other) : null;
}
/** The address without its language: /fr/x is /x. */
export const barePath = (path: string): string => clean(path.replace(/^\/(fr|es)(?=\/|$)/, '') || '/');
/** The address of a page in this language, or the page itself where it has only one. */
export function localPath(path: string, locale: Locale): string {
  const bare = barePath(path);
  if (!hasOwnAddress(bare)) return path;
  return (OTHER as readonly string[]).includes(locale) ? `/${locale}${bare === '/' ? '' : bare}` : bare;
}
/** The three addresses of a page, for search engines. English is also where everybody else is sent. */
export function alternates(path: string, locale: ActiveLocale = 'en') {
  const bare = barePath(path);
  return { canonical: localPath(bare, locale), languages: { en: bare, fr: localPath(bare, 'fr'), es: localPath(bare, 'es'), 'x-default': bare } };
}
