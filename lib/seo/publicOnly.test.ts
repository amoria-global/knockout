import { afterEach, describe, expect, it, vi } from 'vitest';
import { isListedEvent, isTestSlug, onlyPublic } from './publicOnly';
import { fromPrice, photographerDescription, photographerJsonLd, photographerTitle, type ProfileForSeo } from './photographerFacts';
import { eventSeoDescription } from './seo';

const ID: Record<string, string> = { gala: 'e1', 'a-booking': 'e2', aline: 'p1', unfinished: 'p2' };
/** A backend that knows one listed event and one photographer in the directory. {@code broken}: which addresses do not answer. */
const backend = (broken = /$^/) => vi.fn(async (url: string) => {
  if (broken.test(url)) throw new Error('down');
  const json = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body });
  if (url.includes('events/list')) return json({ action: 1, data: { content: [{ id: 'e1' }] } });
  if (url.includes('photographers/cards')) return json({ action: 1, data: { content: [{ id: 'p1' }] } });
  const id = ID[new URL(url).searchParams.get('slug') ?? ''];
  return id ? json({ id }) : json({ error: 'Slug not found' }, 404);
});
const feed = { events: ['gala', 'a-booking'], photographers: ['aline', 'unfinished', 'gone', 'test-test-2', 'play-reviewer-demo'], streams: ['gala', 'a-booking'], galleries: ['qa-photographer-2-qa-cart-album-a', 'kigali-by-night'] };
afterEach(() => vi.unstubAllGlobals());

describe('what search engines are offered', () => {
  it('is only what our own public pages show', async () => {
    vi.stubGlobal('fetch', backend());
    expect(await onlyPublic(feed)).toEqual({ events: ['gala'], photographers: ['aline'], streams: ['gala'], galleries: ['kigali-by-night'] });
    expect(await isListedEvent('e2')).toBe(false);
  });
  it('loses no good page while the backend is down, and still no test page gets in', async () => {
    vi.stubGlobal('fetch', backend(/./));
    expect(await onlyPublic(feed)).toEqual({ events: feed.events, photographers: ['aline', 'unfinished', 'gone'], streams: feed.streams, galleries: ['kigali-by-night'] });
    expect(await isListedEvent('e2')).toBe(true);
    vi.stubGlobal('fetch', backend(/resolve/));
    expect((await onlyPublic(feed)).photographers).toContain('aline');
  });
  it('does not take a real name for a test', () => {
    for (const s of ['testimony-studio', 'qamar-photos', 'demola-visuals', 'reviewer-jane']) expect(isTestSlug(s), s).toBe(false);
  });
});

describe('a photographer in a search result', () => {
  const p: ProfileForSeo = { id: '1', firstName: 'Aline', lastName: 'U.', city: 'Huye', specialties: [{ name: 'Portrait' }, { name: 'Wedding' }],
    packages: [{ price: 200000, currencyAbbreviation: 'RWF', isActive: true }, { price: 150000, currencyAbbreviation: 'RWF' }, { price: 50, currencyAbbreviation: 'RWF' }, { price: 90000, currencyAbbreviation: 'RWF', isActive: false }] };
  it('says what they do, where, and from what price', () => {
    expect(photographerTitle(p)).toBe('Aline U., Wedding Photographer in Huye');
    expect(photographerDescription(p)).toBe('Aline U. is a photographer in Huye, Rwanda for wedding and portrait work. Packages from RWF 150,000. See their work and book on Connekyt.');
  });
  it('leaves out what is not known, and claims no rating nobody gave', () => {
    const bare: ProfileForSeo = { id: '2', firstName: 'Ben', city: 'Goma', rating: 0, reviews: [] };
    expect(photographerDescription(bare)).toBe('Ben is a photographer in Goma. See their work and book on Connekyt.');
    const ld = photographerJsonLd(bare, 'u', 's');
    expect(ld).not.toHaveProperty('aggregateRating');
    expect(ld).not.toHaveProperty('priceRange');
    expect(JSON.stringify(ld)).not.toContain('"RW"');
    expect(fromPrice({ id: '3', packages: [{ price: 100, currencyAbbreviation: 'USD' }, { price: 90000, currencyAbbreviation: 'RWF' }] })).toBeNull();
  });
});

it('never shows the working notes of a booking', () => {
  const d = eventSeoDescription({ id: 'x', title: 'Wedding', eventDate: '2026-12-10', description: '[OFFER_SCOPE] | Client: Individual | Coverage: 6 hrs' });
  expect(d).toBe('Wedding on 2026-12-10. Book or watch live on Amoria Connekyt.');
});

it('keeps the label on a clip from moving the Explore buttons of the same name', async () => {
  const css = (await import('node:fs')).readFileSync('app/explore/explore.css', 'utf8');
  // The label is only placed inside the clip player.
  expect(css).not.toMatch(/^\.xp-pill \{[^}]*position: absolute/m);
});
