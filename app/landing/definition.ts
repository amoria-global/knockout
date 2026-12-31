import { PLAINLY, SUMMARY } from '@/lib/seo/facts';

/** What Connekyt is, in one sentence, as the company says it. English is the original. Shown on the home page and on About. */
export const IS: Record<'en' | 'fr' | 'es', string> = {
  en: SUMMARY,
  fr: 'Connekyt est une marketplace MediaTech tout-en-un développée par Amoria Global Tech, une entreprise technologique basée à Kigali. Elle aide les créateurs visuels et les organisateurs d’événements à gagner davantage grâce aux services créatifs, à la vente de contenus numériques, à la diffusion d’événements en direct, à la recherche de photos par IA et aux expériences numériques interactives.',
  es: 'Connekyt es un marketplace MediaTech todo en uno desarrollado por Amoria Global Tech, una empresa tecnológica con sede en Kigali. Ayuda a los creadores visuales y a los organizadores de eventos a ganar más con servicios creativos, venta de contenido digital, eventos en directo, búsqueda de fotos con IA y experiencias digitales interactivas.',
};
/** What people do here, in the words they search with. */
export const DO: Record<'en' | 'fr' | 'es', string> = {
  en: PLAINLY,
  fr: 'Vous pouvez y réserver des photographes et vidéastes, suivre des événements en direct, retrouver vos photos avec un selfie, et acheter ou vendre des photos et des clips.',
  es: 'Puedes reservar fotógrafos y videógrafos, ver eventos en directo, encontrar tus fotos con un selfie, y comprar o vender fotos y clips.',
};
