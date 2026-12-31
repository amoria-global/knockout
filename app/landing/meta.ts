import type { Metadata } from 'next';
import type { ActiveLocale } from '@/i18n';
import { alternates, localPath } from '@/lib/i18n/paths';
import { DESCRIPTION, HEADLINE } from '@/lib/seo/facts';
import { SITE_NAME, SITE_URL } from '@/lib/seo/seo';

/** What a search result says about the home page, in each language. */
const SAID: Record<ActiveLocale, { title: string; description: string }> = {
  en: { title: HEADLINE, description: DESCRIPTION },
  fr: { title: 'La marketplace MediaTech tout-en-un', description: 'Une marketplace MediaTech tout-en-un par Amoria Global Tech (Kigali) qui aide créateurs visuels et organisateurs d’événements à gagner plus : réservations, vente de contenus, direct, recherche de photos par IA et expériences numériques.' },
  es: { title: 'El marketplace MediaTech todo en uno', description: 'Un marketplace MediaTech todo en uno de Amoria Global Tech (Kigali) que ayuda a creadores visuales y organizadores de eventos a ganar más: reservas, venta de contenido, directos, búsqueda de fotos con IA y experiencias digitales.' },
};
export function homeMetadata(locale: ActiveLocale): Metadata {
  const { title, description } = SAID[locale], full = `${SITE_NAME} | ${title}`, images = [{ url: `${SITE_URL}/opengraph-image`, width: 1200, height: 630 }];
  return {
    title: { absolute: full }, description, alternates: alternates('/', locale),
    openGraph: { type: 'website', siteName: SITE_NAME, title: full, description, url: `${SITE_URL}${localPath('/', locale)}`, locale: { en: 'en_US', fr: 'fr_FR', es: 'es_ES' }[locale], images },
    twitter: { card: 'summary_large_image', title: full, description, images: images.map((i) => i.url) },
  };
}
