import type { Metadata } from 'next';
import type { ActiveLocale } from '@/i18n';
import { alternates, localPath } from '@/lib/i18n/paths';
import { scriptJson } from '@/lib/seo/safeHtml';
import { SITE_URL, staticPageMetadata } from '@/lib/seo/seo';
import { plain } from '../landing/Title';
import { rwf, TOWN } from './copy';
import { fetchKigali } from './data';
import Town from './Town';

const PATH = '/wedding-photographers-in-kigali';

export async function kigaliMetadata(locale: ActiveLocale): Promise<Metadata> {
  const d = await fetchKigali(), c = TOWN[locale];
  return {
    ...staticPageMetadata({ title: c.meta, description: d?.low ? c.metaLine(d.total, rwf(d.low), rwf(d.middle)) : c.lineBare, path: localPath(PATH, locale) }),
    alternates: alternates(PATH, locale),
  };
}

/** The same page at each of its three addresses. */
export default async function KigaliPage({ locale }: { locale: ActiveLocale }) {
  const d = await fetchKigali(), c = TOWN[locale], name = plain(c.title);
  const abs = (href: string) => `${SITE_URL}${href}`;
  const item = (title: string, url: string, i: number) => ({ '@type': 'ListItem', position: i + 1, name: title, item: abs(url) });
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'BreadcrumbList', itemListElement: [item(c.crumb, '/user/photographers', 0), item(name, localPath(PATH, locale), 1)] },
      ...(d ? [{ '@type': 'ItemList', name, numberOfItems: d.people.length, itemListElement: d.people.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.name, url: abs(p.href) })) }] : []),
      { '@type': 'FAQPage', inLanguage: locale, mainEntity: c.questions(d?.total ?? 0, d?.low ? rwf(d.low) : '', d?.middle ? rwf(d.middle) : '').map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: scriptJson(ld) }} />
      <Town data={d} />
    </>
  );
}
