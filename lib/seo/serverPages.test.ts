import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FAQ, FEATURES, SITE_JSONLD, SUMMARY, llmsText } from './facts';
import { isServerPage, serverPages } from './serverPages';

describe('pages that arrive with their content', () => {
  it('covers the public pages people search for, and not a page that needs a sign-in or a payment', () => {
    for (const p of ['/', '/user/photographers', '/user/photographers/', '/user/events', '/user/find-my-photos', '/user/about', '/photographers/legacy-studio', '/user/events/some-event']) expect(isServerPage(p)).toBe(true);
    for (const p of [null, '/user/auth/login', '/user/complete-payment', '/user/events/live-stream', '/user/events/join-event', '/user/events/livestream/some-event', '/photographers/a/b']) expect(isServerPage(p)).toBe(false);
  });
  it('every one of them exists', () => {
    for (const p of serverPages) expect(fs.existsSync(p === '/' ? 'app/page.tsx' : `app${p}/page.tsx`), p).toBe(true);
  });
  it('the styles written inside components travel with the page', () => {
    expect(fs.readFileSync('app/layout.tsx', 'utf8')).toMatch(/<StyledJsxRegistry>\s*<LanguageProvider>/);
  });
});

describe('what search engines and AI tools are told', () => {
  it('is the same everywhere, and says what the platform is', () => {
    const graph = SITE_JSONLD['@graph'] as { '@type': string; description?: string }[];
    expect(graph.map((g) => g['@type'])).toEqual(['Organization', 'WebSite', 'SoftwareApplication']);
    for (const g of graph) expect(g.description).toBe(SUMMARY);
    const text = llmsText({ total: 93, locations: ['Kigali'], categories: ['Wedding'] });
    for (const f of FEATURES) expect(text).toContain(f.text);
    for (const q of FAQ) expect(text).toContain(q.a);
    expect(text).not.toMatch(/93/); // how many people are on the platform is not told anywhere
  });
  it('leaves the counts out when they could not be read, instead of guessing', () => {
    expect(llmsText(null)).not.toContain('Right now');
  });
});
