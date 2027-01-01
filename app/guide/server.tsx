import type { Metadata } from 'next';
import type { ActiveLocale } from '@/i18n';
import { alternates, localPath } from '@/lib/i18n/paths';
import { scriptJson } from '@/lib/seo/safeHtml';
import { SITE_URL, staticPageMetadata } from '@/lib/seo/seo';
import { GUIDE_COPY } from './copy';
import Guide from './Guide';
import { picture, TOURS } from './tours';

const PATH = '/user/guide';
export const guideMetadata = (locale: ActiveLocale): Metadata => ({ ...staticPageMetadata({ title: GUIDE_COPY[locale].meta.title, description: GUIDE_COPY[locale].meta.description, path: localPath(PATH, locale) }), alternates: alternates(PATH, locale) });

/** The same page at each of its three addresses. */
export default function GuidePage({ locale }: { locale: ActiveLocale }) {
  const c = GUIDE_COPY[locale], url = `${SITE_URL}${localPath(PATH, locale)}`;
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebPage', '@id': url, url, name: c.meta.crumb, description: c.meta.description, inLanguage: locale, about: { '@id': `${SITE_URL}/#org` }, hasPart: TOURS.map((t) => ({ '@id': `${url}#${t.id}` })) },
    ...TOURS.map((t) => ({ '@type': 'HowTo', '@id': `${url}#${t.id}`, name: c.tours[t.id].name, inLanguage: locale, step: c.tours[t.id].steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s[0], text: s[1], image: `${SITE_URL}${picture(t.steps[i][0], 'd', locale, 'light')}` })) })),
  ] };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: scriptJson(ld) }} /><Guide /></>;
}
