import type { Metadata } from 'next';
import type { ActiveLocale } from '@/i18n';
import { alternates, localPath } from '@/lib/i18n/paths';
import { scriptJson } from '@/lib/seo/safeHtml';
import { SITE_URL, staticPageMetadata } from '@/lib/seo/seo';
import { GIVE_COPY } from './copy';
import Give from './Give';

const PATH = '/user/donations';
export const giveMetadata = (locale: ActiveLocale): Metadata => ({ ...staticPageMetadata({ title: GIVE_COPY[locale].meta.title, description: GIVE_COPY[locale].meta.description, path: localPath(PATH, locale) }), alternates: alternates(PATH, locale) });

/** The same page at each of its three addresses. */
export default function GivePage({ locale }: { locale: ActiveLocale }) {
  const c = GIVE_COPY[locale], url = `${SITE_URL}${localPath(PATH, locale)}`;
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebPage', '@id': url, url, name: c.meta.crumb, description: c.meta.description, inLanguage: locale, about: { '@id': `${SITE_URL}/#org` }, potentialAction: { '@type': 'DonateAction', recipient: { '@id': `${SITE_URL}/#org` }, target: url } },
    { '@type': 'FAQPage', '@id': `${url}#faq`, inLanguage: locale, mainEntity: c.list.map((q) => ({ '@type': 'Question', name: q.q, acceptedAnswer: { '@type': 'Answer', text: q.a } })) },
  ] };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: scriptJson(ld) }} /><Give /></>;
}
