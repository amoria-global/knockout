import { FAQ, SUMMARY } from '@/lib/seo/facts';

/**
 * The questions in the visitor's language. English stays in lib/seo/facts.ts, which also feeds the structured data. The French and
 * Spanish follow it question by question: change one there and the test asks for the others.
 */
/** Where "How can I pay?" stands. Its first sentence only lists the ways, which the cards do better. */
export const PAYING = 5;
/** The six the owner chose to answer in the open, two by two; the others open at a touch below them. */
export const OPEN = [2, 6, 4, 5, 7, 9];
interface Words { sum: string; faq: { q: string; a: string }[] }
const FR = 'Amoria Connekyt est une plateforme basée à Kigali pour réserver des photographes et vidéastes d’événements, suivre des événements en direct et retrouver vos propres photos grâce à un selfie. Elle est développée par Amoria Global Tech au Rwanda.';
const ES = 'Amoria Connekyt es una plataforma con sede en Kigali para reservar fotógrafos y videógrafos de eventos, ver eventos en directo y encontrar tus propias fotos con un selfie. La desarrolla Amoria Global Tech en Ruanda.';
export const QUESTIONS: Record<'en' | 'fr' | 'es', Words> = {
  en: { sum: SUMMARY, faq: FAQ },
  fr: { sum: FR, faq: [
    { q: 'Qu’est-ce qu’Amoria Connekyt ?', a: FR },
    { q: 'Comment réserver un photographe sur Connekyt ?', a: 'Ouvrez Photographes, choisissez une ville, une date et un budget, comparez les profils, choisissez une formule et envoyez la réservation. Le photographe la confirme et vous suivez tout dans votre compte.' },
    { q: 'Comment choisir un créatif ?', a: 'Cherchez dans son portfolio un événement comme le vôtre. Confirmez qui sera présent, ce que vous recevrez et quand.' },
    { q: 'Comment retrouver mes photos d’un événement ?', a: 'Ouvrez Trouver mes photos, choisissez l’événement ou cherchez dans tous les événements publiés, puis prenez ou envoyez un selfie. Vous voyez les photos où vous semblez apparaître. C’est gratuit et sans compte.' },
    { q: 'Que devient mon selfie ?', a: 'Trouver mes photos compare votre selfie aux photos de l’événement choisi. Nous supprimons le selfie quand vos résultats arrivent. Vous pouvez aussi chercher dans tous les événements publiés. Les événements et albums privés ne sont jamais inclus dans cette recherche.' },
    { q: 'Comment puis-je payer ?', a: 'Avec MTN MoMo, Airtel Money, Visa ou Mastercard. Choisissez parmi les options Mobile Money et carte affichées au paiement. Vérifiez la devise et le total avant de confirmer.' },
    { q: 'Quand le créatif est-il payé ?', a: 'Pour les réservations par étapes, l’argent est versé à mesure que les étapes convenues sont terminées. Relisez le calendrier avant de confirmer. Une partie est retenue jusqu’à la livraison des photos.' },
    { q: 'Puis-je utiliser une photo dans une publicité ?', a: 'Un téléchargement personnel ne couvre pas la publicité. Demandez au créateur une licence adaptée à votre campagne.' },
    { q: 'Puis-je suivre un événement sans y être ?', a: 'Oui. Ouvrez l’événement sur le site, dans l’application ou sur une télé. Certains directs sont gratuits, d’autres demandent un billet, et la page de l’événement l’indique avant le paiement.' },
    { q: 'Puis-je rejoindre un direct privé ?', a: 'Ouvrez l’invitation de votre hôte. Si la diffusion demande un billet, vérifiez votre accès avant le début.' },
    { q: 'Y a-t-il une application Connekyt ?', a: 'Oui, pour Android sur Google Play et pour iPhone sur l’App Store. Le site fonctionne sur tout téléphone, ordinateur ou tablette.' },
    { q: 'Quelles langues sont disponibles ?', a: 'L’anglais, le français et l’espagnol.' },
  ] },
  es: { sum: ES, faq: [
    { q: '¿Qué es Amoria Connekyt?', a: ES },
    { q: '¿Cómo reservo un fotógrafo en Connekyt?', a: 'Abre Fotógrafos, elige una ciudad, una fecha y un presupuesto, compara perfiles, escoge un paquete y envía la reserva. El fotógrafo la confirma y tú lo sigues todo en tu cuenta.' },
    { q: '¿Cómo elijo a un creativo?', a: 'Busca en su portafolio un evento como el tuyo. Confirma quién asistirá, qué recibirás y cuándo llegará.' },
    { q: '¿Cómo encuentro mis fotos de un evento?', a: 'Abre Encontrar mis fotos, elige el evento o busca en todos los eventos publicados y hazte o sube un selfie. Verás las fotos en las que parece que sales. Es gratis y no necesitas cuenta.' },
    { q: '¿Qué pasa con mi selfie?', a: 'Encontrar mis fotos compara tu selfie con las fotos del evento que eliges. Borramos el selfie cuando te damos los resultados. También puedes buscar en todos los eventos publicados. Los eventos y álbumes privados nunca se buscan así.' },
    { q: '¿Cómo puedo pagar?', a: 'Con MTN MoMo, Airtel Money, Visa o Mastercard. Elige entre las opciones de dinero móvil y tarjeta que aparecen al pagar. Revisa la moneda y el total antes de confirmar.' },
    { q: '¿Cuándo cobra el creativo?', a: 'En las reservas por etapas, el dinero se libera a medida que se completan las etapas acordadas. Revisa el calendario antes de confirmar. Una parte queda retenida hasta la entrega de las fotos.' },
    { q: '¿Puedo usar una foto en un anuncio?', a: 'Una descarga personal no cubre la publicidad. Pide al creador una licencia que cubra tu campaña.' },
    { q: '¿Puedo ver un evento sin estar allí?', a: 'Sí. Abre el evento en la web, en la aplicación o en una tele. Algunos directos son gratis y otros necesitan entrada, y la página del evento lo indica antes de pagar.' },
    { q: '¿Puedo unirme a un directo privado?', a: 'Abre la invitación de tu anfitrión. Si la transmisión pide entrada, confirma tu acceso antes de que empiece.' },
    { q: '¿Hay una aplicación de Connekyt?', a: 'Sí, para Android en Google Play y para iPhone en la App Store. La web funciona en cualquier teléfono, ordenador o tableta.' },
    { q: '¿Qué idiomas hay?', a: 'Inglés, francés y español.' },
  ] },
};
