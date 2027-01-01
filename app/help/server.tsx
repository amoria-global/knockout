import type { Metadata } from 'next';
import type { ActiveLocale } from '@/i18n';
import type { Topic } from '@/lib/help/paths';
import { alternates, localPath } from '@/lib/i18n/paths';
import { faqJsonLd } from '@/lib/seo/facts';
import { scriptJson } from '@/lib/seo/safeHtml';
import { SITE_URL, staticPageMetadata } from '@/lib/seo/seo';
import { ANSWERS } from './answers';
import Center from './Center';
import { HELP_COPY } from './copy';
import TopicPage from './Topic';

const CENTER = '/user/help-center', meta = (path: string, locale: ActiveLocale, title: string, description: string): Metadata => ({ ...staticPageMetadata({ title, description, path: localPath(path, locale) }), alternates: alternates(path, locale) });
export const centerMetadata = (locale: ActiveLocale) => meta(CENTER, locale, HELP_COPY[locale].meta.title, HELP_COPY[locale].meta.description);
export const topicMetadata = (topic: Topic, locale: ActiveLocale) => meta(`/user/help/${topic}`, locale, ...HELP_COPY[locale].by[topic].meta);
const Data = ({ of }: { of: object }) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: scriptJson(of) }} />;

export function CenterPage({ locale }: { locale: ActiveLocale }) {
  const c = HELP_COPY[locale], url = `${SITE_URL}${localPath(CENTER, locale)}`;
  return <><Data of={{ '@context': 'https://schema.org', '@type': 'CollectionPage', '@id': url, url, name: c.meta.crumb, description: c.meta.description, inLanguage: locale, about: { '@id': `${SITE_URL}/#org` }, hasPart: Object.entries(c.by).map(([t, s]) => ({ '@type': 'FAQPage', name: s.name, url: `${SITE_URL}${localPath(`/user/help/${t}`, locale)}` })) }} /><Center /></>;
}
export function HelpTopic({ topic, locale }: { topic: Topic; locale: ActiveLocale }) {
  const c = HELP_COPY[locale], crumbs = [[c.center, CENTER], [c.by[topic].name, `/user/help/${topic}`]];
  return <><Data of={faqJsonLd(ANSWERS[locale].filter((a) => a.topic === topic), locale)} /><Data of={{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE_URL}${localPath(path, locale)}` })) }} /><TopicPage topic={topic} /></>;
}

const WAYS: Record<ActiveLocale, [string, string]> = {
  en: ['Payment Methods by Country | Connekyt', 'Pay on Connekyt with Mobile Money in 13 African countries, or with Visa and Mastercard anywhere. See the networks in your country.'],
  fr: ['Moyens de paiement par pays | Connekyt', 'Payez sur Connekyt par Mobile Money dans 13 pays d’Afrique, ou par Visa et Mastercard partout. Voyez les réseaux de votre pays.'],
  es: ['Formas de pago por país | Connekyt', 'Paga en Connekyt con dinero móvil en 13 países de África, o con Visa y Mastercard en todas partes. Mira las redes de tu país.'],
};
export const waysMetadata = (locale: ActiveLocale) => meta('/user/help/payment-methods', locale, ...WAYS[locale]);
