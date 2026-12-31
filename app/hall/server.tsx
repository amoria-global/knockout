import type { Metadata } from 'next';
import type { ActiveLocale } from '@/i18n';
import { alternates, localPath } from '@/lib/i18n/paths';
import { scriptJson } from '@/lib/seo/safeHtml';
import { SITE_URL, staticPageMetadata } from '@/lib/seo/seo';
import { HALL } from './copy';
import Hall, { EVENT, IGIHE } from './Hall';

const PATH = '/user/hall-of-fame';
export const hallMetadata = (locale: ActiveLocale): Metadata => ({ ...staticPageMetadata({ title: HALL[locale].meta.title, description: HALL[locale].meta.description, path: localPath(PATH, locale) }), alternates: alternates(PATH, locale) });

/** The same page at each of its three addresses. */
export default function HallPage({ locale }: { locale: ActiveLocale }) {
  const c = HALL[locale];
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'CollectionPage', name: c.meta.crumb, description: c.meta.description, url: `${SITE_URL}${localPath(PATH, locale)}`, inLanguage: locale, publisher: { '@id': `${SITE_URL}/#org` } },
    { '@type': 'ItemList', name: c.meta.crumb, itemListElement: [
      { '@type': 'ListItem', position: 1, item: { '@type': 'MusicEvent', name: 'Umudende Live Concert', startDate: '2026-05-29T19:00:00+02:00', eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/MixedEventAttendanceMode', location: { '@type': 'Place', name: 'Kigali Universe', address: { '@type': 'PostalAddress', addressLocality: 'Kigali', addressCountry: 'RW' } }, performer: [{ '@type': 'Person', name: 'Jules Sentore' }, { '@type': 'Person', name: 'Masamba Intore' }], image: `${SITE_URL}/hall/sentore.webp`, url: `${SITE_URL}${EVENT}` } },
      { '@type': 'ListItem', position: 2, item: { '@type': 'NewsMediaOrganization', name: 'Igihe', url: IGIHE.site, sameAs: [IGIHE.instagram] } },
    ] },
    { '@type': 'FAQPage', inLanguage: locale, mainEntity: c.ask.faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ] };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: scriptJson(ld) }} /><Hall /></>;
}
