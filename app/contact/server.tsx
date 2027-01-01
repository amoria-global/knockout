import type { Metadata } from 'next';
import type { ActiveLocale } from '@/i18n';
import { alternates, localPath } from '@/lib/i18n/paths';
import { scriptJson } from '@/lib/seo/safeHtml';
import { SITE_URL, staticPageMetadata } from '@/lib/seo/seo';
import Contact from './Contact';
import { CONTACT_COPY } from './copy';

const PATH = '/user/contact_us';
export const contactMetadata = (locale: ActiveLocale): Metadata => ({ ...staticPageMetadata({ title: CONTACT_COPY[locale].meta.title, description: CONTACT_COPY[locale].meta.description, path: localPath(PATH, locale) }), alternates: alternates(PATH, locale) });

/** The same page at each of its three addresses. */
export default function ContactPage({ locale }: { locale: ActiveLocale }) {
  const c = CONTACT_COPY[locale];
  const ld = { '@context': 'https://schema.org', '@type': 'ContactPage', name: c.meta.crumb, description: c.meta.description, url: `${SITE_URL}${localPath(PATH, locale)}`, inLanguage: locale, about: { '@id': `${SITE_URL}/#org` },
    mainEntity: { '@type': 'ContactPoint', contactType: 'customer support', telephone: '+250788437347', email: 'info@connekyt.com', availableLanguage: ['English', 'French', 'Spanish'], hoursAvailable: { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], opens: '09:00', closes: '19:00' } } };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: scriptJson(ld) }} /><Contact /></>;
}
