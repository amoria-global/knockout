import { afterEach, expect, it, vi } from 'vitest';
import { fetchLandingData } from './data';

afterEach(() => vi.unstubAllGlobals());

/**
 * The home page is a file built ahead. One request that says "never keep this" turns it into a page built for each visitor: it is slower
 * then, and every address that does not exist answers 200 instead of 404, because /[lang] stops being a closed list. That happened once.
 */
it('asks for nothing that may not be kept, so the home page stays a ready file', async () => {
  const asked: [string, RequestInit & { next?: { revalidate?: number } }][] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, how: RequestInit = {}) => {
    asked.push([String(url), how]);
    const data = String(url).includes('/seo/sitemap/data') ? { photographers: ['aline-studio'], events: [], streams: [], galleries: [] } : { content: [{ id: 'p1', name: 'Aline', pictures: ['https://x/a.jpg', 'https://x/b.jpg'] }], items: [], totalElements: 1 };
    return new Response(JSON.stringify({ action: 1, data }), { status: 200, headers: { 'content-type': 'application/json' } });
  }));
  await fetchLandingData();
  expect(asked.some(([u]) => u.includes('/seo/sitemap/data'))).toBe(true);
  for (const [u, how] of asked) { expect(how.cache, u).not.toBe('no-store'); expect(how.next?.revalidate, u).toBeGreaterThan(0); }
});
