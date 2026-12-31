import { pathLocale } from '@/lib/i18n/paths';

/**
 * Public pages whose first answer already holds their content, in English, before any script runs. Search engines and AI tools read
 * that answer, and people see the page sooner. Pages are added one at a time, each checked in a browser first: a page that is not
 * here still waits for the visitor's language before it draws anything.
 */
const PAGES = new Set([
  '/', '/user/photographers', '/user/events', '/user/find-my-photos', '/user/about', '/user/help-center', '/user/photographer-guide',
  '/user/trust-safety', '/user/privacy-policy', '/user/terms-of-service', '/user/contact_us', '/user/hall-of-fame', '/explore', '/wedding-photographers-in-kigali',
  '/get-app', '/explore/license', '/user/donations', '/user/help/booking', '/user/help/my-account', '/user/help/payment', '/user/help/payment-methods',
  '/user/help/security', '/user/help/technical-support', '/features',
]);

/** One photographer's page, one event's page and one album's page, by their names in the address. */
const ONE_OF_MANY = /^\/(photographers|features|user\/events|user\/browse-photos)\/[^/]+$/;
/** Screens that live beside the events: buying, joining and watching depend on the visitor. */
const NOT_AN_EVENT = /^\/user\/(events\/(join-event|join-package|livestream|live-stream|view-event)|browse-photos\/(recover|purchase))$/;

export function isServerPage(pathname: string | null): boolean {
  if (!pathname) return false;
  const path = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
  return PAGES.has(path) || pathLocale(path) !== null || (ONE_OF_MANY.test(path) && !NOT_AN_EVENT.test(path));
}

export const serverPages = [...PAGES];
