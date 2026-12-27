import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { alternates, barePath, hasOwnAddress, localPath, LOCALIZED, OTHER, pathLocale } from './paths';

describe('addresses in French and Spanish', () => {
  it('say their language, and no other address does', () => {
    expect(['/fr', '/es/', '/fr/wedding-photographers-in-kigali'].map(pathLocale)).toEqual(['fr', 'es', 'fr']);
    for (const p of ['/', '/en', '/france', '/es-event', '/fr/user/events', '/user/fr', null]) expect(pathLocale(p), String(p)).toBeNull();
  });
  it('lead from one language to another and back', () => {
    for (const p of LOCALIZED) for (const l of OTHER) {
      expect(barePath(localPath(p, l))).toBe(p);
      expect(pathLocale(localPath(p, l))).toBe(l);
      expect(localPath(localPath(p, l), 'en')).toBe(p);
    }
    expect(localPath('/user/events', 'fr')).toBe('/user/events');
    expect(hasOwnAddress('/user/events')).toBe(false);
  });
  it('name each other in the same way from every side, as search engines require', () => {
    const [en, fr, es] = (['en', 'fr', 'es'] as const).map((l) => alternates('/wedding-photographers-in-kigali', l));
    expect(fr.languages).toEqual(en.languages);
    expect(es.languages).toEqual(en.languages);
    expect(fr.canonical).toBe('/fr/wedding-photographers-in-kigali');
    expect(alternates('/', 'fr').canonical).toBe('/fr');
  });
});

it('sends no other language and no dictionary with every page', () => {
  const all = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
  const shared = [...all('app/providers'), ...all('lib/i18n'), 'app/layout.tsx'].filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.'));
  for (const f of shared) {
    const src = fs.readFileSync(f, 'utf8');
    expect(src, f).not.toMatch(/^import [^\n]*messages\/(fr|es|rw|sw)\.json/m);
    if (!f.endsWith('domDictionary.ts')) expect(src, f).not.toMatch(/^import (?!type)[^\n]*(domTranslations|domDictionary)/m);
  }
  // The SDK is 100 KB compressed, and only its types may be named outside the server.
  for (const f of ['instrumentation-client.ts', ...all('lib/errorSystem')].filter((x) => !x.includes('.test.') && !x.endsWith('sdkParts.ts'))) expect(fs.readFileSync(f, 'utf8'), f).not.toMatch(/^import (?!type)[^\n]*@sentry/m);
});

it('lets no outside style file hold back a page', () => {
  const all = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
  for (const f of all('app').filter((x) => /\.(tsx?|css)$/.test(x) && !x.includes('.test.'))) expect(fs.readFileSync(f, 'utf8'), f).not.toMatch(/@import\s+url\(['"]?https?:/);
});
