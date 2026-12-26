import { clamp, photographerDisplayName, SITE_NAME, type SeoPhotographer } from './seo';

/** What a photographer's page says about them in a search result: the work, the place and the price they gave themselves. Nothing is added. */
export interface ProfileForSeo extends SeoPhotographer {
  specialties?: ({ name?: string } | string)[];
  packages?: { price?: number; currencyAbbreviation?: string; isActive?: boolean }[];
  reviews?: unknown[];
  rating?: number;
}

const RWANDA = new Set(('kigali gasabo kicukiro nyarugenge bugesera gatsibo kayonza kirehe ngoma nyagatare rwamagana burera gakenke gicumbi musanze rulindo gisagara huye '
  + 'kamonyi muhanga nyamagabe nyanza nyaruguru ruhango karongi ngororero nyabihu nyamasheke rubavu rusizi rutsiro').split(' '));
const list = (words: string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

export function kindsOf(p: ProfileForSeo): string[] {
  const all = (p.specialties ?? []).map((s) => (typeof s === 'string' ? s : s?.name ?? '').trim()).filter(Boolean);
  // People look for a wedding photographer far more than for anything else on this list.
  return [...new Set(all)].sort((a, b) => Number(/wedding/i.test(b)) - Number(/wedding/i.test(a)));
}
export function placeOf(p: ProfileForSeo): string {
  const city = (p.city ?? '').trim();
  return city && RWANDA.has(city.toLowerCase()) ? `${city}, Rwanda` : city;
}
/** The lowest price among their packages. Under ten dollars or so is a slip of the keyboard and is left out. */
export function fromPrice(p: ProfileForSeo): { amount: number; currency: string } | null {
  const able = (p.packages ?? []).filter((k) => k.isActive !== false && k.currencyAbbreviation && (k.price ?? 0) >= (k.currencyAbbreviation === 'RWF' ? 10_000 : 10));
  const first = able[0]?.currencyAbbreviation;
  if (!first || able.some((k) => k.currencyAbbreviation !== first)) return null;
  return { amount: Math.min(...able.map((k) => k.price!)), currency: first };
}
const said = (m: { amount: number; currency: string }) => `${m.currency} ${m.amount.toLocaleString('en-US')}`;

export function photographerTitle(p: ProfileForSeo): string {
  const kind = kindsOf(p)[0], city = (p.city ?? '').trim();
  return `${photographerDisplayName(p)}, ${kind ? `${kind} ` : ''}Photographer${city ? ` in ${city}` : ''}`;
}
export function photographerDescription(p: ProfileForSeo): string {
  const name = photographerDisplayName(p), kinds = kindsOf(p).slice(0, 3).map((k) => k.toLowerCase()), place = placeOf(p), price = fromPrice(p), reviews = p.reviews?.length ?? 0;
  const who = `${name} is a photographer${place ? ` in ${place}` : ''}${kinds.length ? ` for ${list(kinds)} work` : ''}.`;
  const more = [price && `Packages from ${said(price)}.`, reviews > 0 && p.rating ? `Rated ${p.rating} of 5 by ${reviews} ${reviews === 1 ? 'client' : 'clients'}.` : ''].filter(Boolean).join(' ');
  return clamp(`${who} ${more} See their work and free dates, then book on Connekyt.`.replace(/\s+/g, ' '), 170);
}

export function photographerJsonLd(p: ProfileForSeo, url: string, site: string, image?: string) {
  const price = fromPrice(p), city = (p.city ?? '').trim(), reviews = p.reviews?.length ?? 0, kinds = kindsOf(p);
  const own = (p.about || p.professionalPhilosophy || '').trim();
  return {
    '@context': 'https://schema.org', '@type': 'ProfessionalService', name: photographerDisplayName(p),
    description: own.length >= 60 ? clamp(own, 300) : photographerDescription(p),
    ...(city ? { address: { '@type': 'PostalAddress', addressLocality: city, ...(RWANDA.has(city.toLowerCase()) ? { addressCountry: 'RW' } : {}) }, areaServed: city } : {}),
    ...(kinds.length ? { knowsAbout: kinds.map((k) => `${k} photography`) } : {}),
    ...(price ? { priceRange: `From ${said(price)}`, makesOffer: { '@type': 'Offer', name: 'Photography package', priceSpecification: { '@type': 'PriceSpecification', minPrice: price.amount, priceCurrency: price.currency } } } : {}),
    ...(reviews > 0 && p.rating ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: p.rating, reviewCount: reviews } } : {}),
    ...(image ? { image } : {}),
    url,
    provider: { '@type': 'Organization', name: SITE_NAME, url: site },
  };
}
