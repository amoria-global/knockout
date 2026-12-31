import type { Metadata } from 'next';
import type { ActiveLocale } from '@/i18n';
import { FEATURE_LIST, featureBySlug, featurePath } from '@/lib/features/list';
import { alternates, localPath } from '@/lib/i18n/paths';
import { scriptJson } from '@/lib/seo/safeHtml';
import { SITE_URL, staticPageMetadata } from '@/lib/seo/seo';
import type { ExploreItem } from '../explore/exploreApi';
import { fetchLandingData } from '../landing/data';
import Feature from './Feature';
import Hub from './Hub';
import { ALL } from './words/all';
import { SHORT } from './words/short';

/** The same page at each of its three addresses, with its own title and the questions it answers. */
export const featureSlugs = () => FEATURE_LIST.map((f) => ({ slug: f.slug }));
const named = (path: string, locale: ActiveLocale, title: string, description: string): Metadata => ({ ...staticPageMetadata({ title, description, path: localPath(path, locale) }), alternates: alternates(path, locale) });
const url = (path: string, locale: ActiveLocale) => `${SITE_URL}${localPath(path, locale)}`;
const crumb = (name: string, item: string, i: number) => ({ '@type': 'ListItem', position: i + 1, name, item });

export const hubMetadata = (locale: ActiveLocale) => named('/features', locale, SHORT[locale].title, SHORT[locale].description);
export function featureMetadata(slug: string, locale: ActiveLocale): Metadata {
  const f = featureBySlug(slug);
  return f ? named(featurePath(slug), locale, ALL[locale][f.id].title, ALL[locale][f.id].description) : {};
}

export function HubPage({ locale }: { locale: ActiveLocale }) {
  const s = SHORT[locale];
  const ld = { '@context': 'https://schema.org', '@type': 'ItemList', name: s.title, itemListElement: FEATURE_LIST.map((f, i) => ({ '@type': 'ListItem', position: i + 1, name: s.names[f.id], url: url(featurePath(f.slug), locale) })) };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: scriptJson(ld) }} /><Hub /></>;
}

/** Four photos for sale, from as many creators and albums as there are. */
function mixed(all: ExploreItem[]): ExploreItem[] {
  const pick: ExploreItem[] = [], list = all.filter((x) => x.thumbnailUrl);
  for (const key of [(x: ExploreItem) => x.creator.id, (x: ExploreItem) => x.albumId, (x: ExploreItem) => x.id]) for (const x of list) if (pick.length < 4 && !pick.some((p) => key(p) === key(x))) pick.push(x);
  return pick;
}

export async function FeaturePage({ slug, locale }: { slug: string; locale: ActiveLocale }) {
  const f = featureBySlug(slug)!, c = ALL[locale][f.id], s = SHORT[locale];
  // Real people and real photos for sale, only on the pages that show them.
  const d = f.id === 'book' || f.id === 'sell' ? await fetchLandingData() : null;
  const real = { people: f.id === 'book' ? d!.cards : [], slugs: f.id === 'book' ? d!.slugs : {}, explore: f.id === 'sell' ? mixed(d!.explore) : [] };
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'BreadcrumbList', itemListElement: [crumb(s.crumb, url('/features', locale), 0), crumb(s.names[f.id], url(featurePath(slug), locale), 1)] },
    { '@type': 'Service', '@id': `${SITE_URL}/#service-${f.id}`, name: s.names[f.id], description: c.description, url: url(featurePath(slug), locale), provider: { '@id': `${SITE_URL}/#org` } },
    { '@type': 'FAQPage', inLanguage: locale, mainEntity: c.faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ] };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: scriptJson(ld) }} /><Feature id={f.id} real={real} /></>;
}
