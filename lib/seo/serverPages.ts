/**
 * Public pages whose first answer already holds their content, in English, before any script runs. Search engines and AI tools read
 * that answer, and people see the page sooner. Pages are added one at a time, each checked in a browser first: a page that is not
 * here still waits for the visitor's language before it draws anything.
 */
const PAGES = new Set([
  '/', '/user/photographers', '/user/events', '/user/find-my-photos', '/user/about', '/user/help-center', '/user/photographer-guide',
  '/user/trust-safety', '/user/privacy-policy', '/user/terms-of-service', '/user/contact_us', '/user/hall-of-fame',
]);

export function isServerPage(pathname: string | null): boolean {
  if (!pathname) return false;
  return PAGES.has(pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname);
}

export const serverPages = [...PAGES];
