import type { Metadata } from 'next';
import type { ActiveLocale } from '@/i18n';
import { alternates, localPath } from '@/lib/i18n/paths';
import { SITE_NAME, SITE_URL } from '@/lib/seo/seo';

/** What a search result says about the home page, in each language. */
const SAID: Record<ActiveLocale, { title: string; description: string }> = {
  en: { title: 'Event Photographers, Live Streams and Photo Search', description: 'Discover creative talent in Rwanda, experience weddings, concerts and graduations live, find your photos with a selfie, and buy or sell unforgettable moments.' },
  fr: { title: 'Photographes d’événements, direct et recherche de photos', description: 'Trouvez un photographe au Rwanda, suivez mariages, concerts et remises de diplômes en direct, retrouvez vos photos avec un selfie, achetez ou vendez vos moments.' },
  es: { title: 'Fotógrafos de eventos, directos y búsqueda de fotos', description: 'Encuentra fotógrafos en Ruanda, mira bodas, conciertos y graduaciones en directo, encuentra tus fotos con un selfie y compra o vende momentos inolvidables.' },
};
export function homeMetadata(locale: ActiveLocale): Metadata {
  const { title, description } = SAID[locale], full = `${SITE_NAME}: ${title}`, images = [{ url: `${SITE_URL}/opengraph-image`, width: 1200, height: 630 }];
  return {
    title: { absolute: full }, description, alternates: alternates('/', locale),
    openGraph: { type: 'website', siteName: SITE_NAME, title: full, description, url: `${SITE_URL}${localPath('/', locale)}`, locale: { en: 'en_US', fr: 'fr_FR', es: 'es_ES' }[locale], images },
    twitter: { card: 'summary_large_image', title: full, description, images: images.map((i) => i.url) },
  };
}
