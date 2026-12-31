import { ALL } from '@/app/features/words/all';
import { SHORT } from '@/app/features/words/short';
import { FEATURE_LIST, featurePath } from '@/lib/features/list';
import { APP_STORE_URL, PLAY_STORE_URL } from '@/lib/qr/eventQr';
import { CONTACT, FEATURES, SUMMARY } from './facts';
import { SITE_NAME, SITE_URL } from './seo';

/** Only for the server: it knows the words of every feature page, and no phone should have to load them. */
const PROFILES = ['https://www.instagram.com/connekyt/', 'https://x.com/connekyt', 'https://www.linkedin.com/in/amoria-connekyt-b73b013b9/', PLAY_STORE_URL, APP_STORE_URL];
/** What can be had here, each with its own page. */
export const SERVICES = FEATURE_LIST.map((f) => ({ id: f.id, name: SHORT.en.names[f.id], type: ALL.en[f.id].title, text: ALL.en[f.id].description, path: featurePath(f.slug) }));

/** The company, the site, the app and the services, for every page. */
export const SITE_JSONLD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#org`,
      name: SITE_NAME,
      alternateName: 'connekyt.com',
      url: SITE_URL,
      logo: `${SITE_URL}/connekytlogo.png`,
      description: SUMMARY,
      parentOrganization: { '@type': 'Organization', name: 'Amoria Global Tech Ltd.', url: 'https://www.amoriaglobal.com/' },
      address: { '@type': 'PostalAddress', streetAddress: CONTACT.street, addressLocality: CONTACT.city, addressCountry: CONTACT.country },
      contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', telephone: CONTACT.phone.replace(/ /g, ''), availableLanguage: ['English', 'French'] },
      areaServed: { '@type': 'Country', name: 'Rwanda' },
      knowsAbout: ['MediaTech', 'Event technology', 'Event photography', 'Live event streaming', 'Face search in event photos', 'Digital content sales'],
      makesOffer: SERVICES.map((s) => ({ '@type': 'Offer', itemOffered: { '@id': `${SITE_URL}/#service-${s.id}` } })),
      sameAs: PROFILES,
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      alternateName: 'connekyt.com',
      description: SUMMARY,
      inLanguage: ['en', 'fr', 'es'],
      publisher: { '@id': `${SITE_URL}/#org` },
    },
    {
      '@type': 'SoftwareApplication',
      '@id': `${SITE_URL}/#app`,
      name: SITE_NAME,
      applicationCategory: 'MultimediaApplication',
      operatingSystem: 'Android, iOS, Web',
      description: SUMMARY,
      featureList: FEATURES.map((f) => f.title),
      installUrl: [PLAY_STORE_URL, APP_STORE_URL],
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD', description: 'Free to join and to search' },
      publisher: { '@id': `${SITE_URL}/#org` },
    },
    ...SERVICES.map((s) => ({
      '@type': 'Service',
      '@id': `${SITE_URL}/#service-${s.id}`,
      name: s.name,
      serviceType: s.type,
      description: s.text,
      url: `${SITE_URL}${s.path}`,
      provider: { '@id': `${SITE_URL}/#org` },
      areaServed: { '@type': 'Country', name: 'Rwanda' },
    })),
  ],
};
