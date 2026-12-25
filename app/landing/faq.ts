import { FAQ, SUMMARY } from '@/lib/seo/facts';

/**
 * The questions in the visitor's language. English stays in lib/seo/facts.ts, which also feeds the structured data. The French and
 * Spanish follow it question by question: change one there and the test asks for the others.
 */
interface Words { sum: string; faq: { q: string; a: string }[] }
const FR = 'Amoria Connekyt est une plateforme basée à Kigali pour réserver des photographes et vidéastes d’événements, suivre des événements en direct et retrouver vos propres photos grâce à un selfie. Elle est développée par Amoria Global Tech au Rwanda.';
const ES = 'Amoria Connekyt es una plataforma con sede en Kigali para reservar fotógrafos y videógrafos de eventos, ver eventos en directo y encontrar tus propias fotos con un selfie. La desarrolla Amoria Global Tech en Ruanda.';
export const QUESTIONS: Record<'en' | 'fr' | 'es', Words> = {
  en: { sum: SUMMARY, faq: FAQ },
  fr: { sum: FR, faq: [
    { q: 'Qu’est-ce qu’Amoria Connekyt ?', a: FR },
    { q: 'Comment réserver un photographe sur Connekyt ?', a: 'Ouvrez Photographes, choisissez une ville, une date et un budget, comparez les profils, choisissez une formule et envoyez la réservation. Le photographe la confirme et vous suivez tout dans votre compte.' },
    { q: 'Comment retrouver mes photos d’un événement ?', a: 'Ouvrez Trouver mes photos, choisissez l’événement ou cherchez dans tous les événements publiés, puis prenez ou envoyez un selfie. Vous voyez les photos où vous semblez apparaître. C’est gratuit et sans compte.' },
    { q: 'Que devient mon selfie ?', a: 'Il est comparé aux photos de l’événement, puis supprimé quand les résultats arrivent. Il n’est ni conservé ni utilisé pour autre chose. Les événements et albums privés ne sont jamais inclus dans cette recherche.' },
    { q: 'Comment puis-je payer ?', a: 'Avec MTN MoMo, Airtel Money, Visa ou Mastercard. Pour les réservations, une partie du paiement est retenue jusqu’à ce que le photographe livre les photos.' },
    { q: 'Puis-je suivre un événement sans y être ?', a: 'Oui. Ouvrez l’événement sur le site, dans l’application ou sur une télé. Certains directs sont gratuits, d’autres demandent un billet, et la page de l’événement l’indique avant le paiement.' },
    { q: 'Y a-t-il une application Connekyt ?', a: 'Oui, pour Android sur Google Play et pour iPhone sur l’App Store. Le site fonctionne sur tout téléphone, ordinateur ou tablette.' },
    { q: 'Quelles langues sont disponibles ?', a: 'L’anglais, le français et l’espagnol.' },
  ] },
  es: { sum: ES, faq: [
    { q: '¿Qué es Amoria Connekyt?', a: ES },
    { q: '¿Cómo reservo un fotógrafo en Connekyt?', a: 'Abre Fotógrafos, elige una ciudad, una fecha y un presupuesto, compara perfiles, escoge un paquete y envía la reserva. El fotógrafo la confirma y tú lo sigues todo en tu cuenta.' },
    { q: '¿Cómo encuentro mis fotos de un evento?', a: 'Abre Encontrar mis fotos, elige el evento o busca en todos los eventos publicados y hazte o sube un selfie. Verás las fotos en las que parece que sales. Es gratis y no necesitas cuenta.' },
    { q: '¿Qué pasa con mi selfie?', a: 'Se compara con las fotos del evento y se borra cuando llegan los resultados. No se guarda ni se usa para nada más. Los eventos y álbumes privados nunca se buscan así.' },
    { q: '¿Cómo puedo pagar?', a: 'Con MTN MoMo, Airtel Money, Visa o Mastercard. En las reservas, parte del pago queda retenida hasta que el fotógrafo entrega las fotos.' },
    { q: '¿Puedo ver un evento sin estar allí?', a: 'Sí. Abre el evento en la web, en la aplicación o en una tele. Algunos directos son gratis y otros necesitan entrada, y la página del evento lo indica antes de pagar.' },
    { q: '¿Hay una aplicación de Connekyt?', a: 'Sí, para Android en Google Play y para iPhone en la App Store. La web funciona en cualquier teléfono, ordenador o tableta.' },
    { q: '¿Qué idiomas hay?', a: 'Inglés, francés y español.' },
  ] },
};
