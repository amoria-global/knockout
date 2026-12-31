import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { featureBySlug } from '@/lib/features/list';
import { FAQ, FEATURES, SUMMARY, llmsText } from './facts';
import { SERVICES, SITE_JSONLD } from './siteGraph';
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
    expect(graph.map((g) => g['@type'])).toEqual(['Organization', 'WebSite', 'SoftwareApplication', ...SERVICES.map(() => 'Service')]);
    for (const g of graph.slice(0, 3)) expect(g.description).toBe(SUMMARY);
    // Every service offered by the company is described, and leads to a page that exists.
    expect(SERVICES).toHaveLength(8);
    for (const s of SERVICES) expect(featureBySlug(s.path.replace('/features/', '')), s.path).toBeTruthy();
    const text = llmsText({ total: 93, locations: ['Kigali'], categories: ['Wedding'] });
    for (const f of FEATURES) expect(text).toContain(f.text);
    for (const q of FAQ) expect(text).toContain(q.a);
    expect(text).not.toMatch(/93/); // how many people are on the platform is not told anywhere
  });
  it('calls the platform by its one name, everywhere people or search engines can read it', () => {
    // Addresses of others (LinkedIn) keep what they are.
    const read = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? read(`${dir}/${f.name}`) : /\.(tsx?|json|css)$/.test(f.name) && !/\.test\./.test(f.name) ? [`${dir}/${f.name}`] : []));
    expect(['app', 'lib', 'messages'].flatMap(read).filter((f) => /amoria\s?connek/i.test(fs.readFileSync(f, 'utf8')))).toEqual([]);
  });
  it('leaves the counts out when they could not be read, instead of guessing', () => {
    expect(llmsText(null)).not.toContain('Right now');
  });
});
