import type { FeatureId } from '@/lib/features/list';

/** What the dial says: the names and one line of each feature. Kept apart from the pages, because the home page has a dial too. */
const en = {
  title: 'Everything Connekyt Does', description: 'Eight features in one marketplace: book creators, stream events live, find photos with AI, sell moments, make memory books, collect wishes, run events and manage creative work.',
  h1: 'One dial. *Every moment*.', line: 'Turn it and see what Connekyt does for creators, organizers and the people they celebrate with.',
  dial: 'Features. Turn the dial.', open: 'See how it works', all: 'All _eight_, in short.', other: 'Turn to *something else*.', stop: 'Stop the dial', start: 'Let the dial turn', crumb: 'Features',
  names: {
    book: 'Book Creators',
    live: 'Live Streaming',
    find: 'Find Photos (AI)',
    sell: 'Sell Moments',
    memory: 'Digital Memory Book',
    wishes: 'Memory Wishes',
    events: 'Event Management',
    work: 'Creator Workspace',
  } as Record<FeatureId, string>,
  lines: {
    book: 'See real work, real prices and free dates. Then book the photographer or videographer who sees your day the way you do.',
    live: 'Stream your event from a phone or a camera. Those who cannot travel watch from their sofa, chat, and send wishes and gifts to the stage.',
    find: 'Hundreds of photos from one event, and you are in twelve of them. Face search picks out those twelve in a moment.',
    sell: 'The photo nobody ordered may be the one somebody is looking for. Put a price on it and let people find it.',
    memory: 'Choose the photos that tell the story. Your photographer finishes the book, and it comes back with pages that turn.',
    wishes: 'Guests scan a code and leave a card or a video, near or far. You keep how they sounded that day.',
    events: 'One page for your event, one code for your guests, and everything behind it in one place.',
    work: 'Bookings, contracts, albums, sales and payouts stand on one desk, so that you can go back behind the camera.',
  } as Record<FeatureId, string>,
};
export type Short = typeof en;
const fr: Short = {
  title: 'Tout ce que fait Connekyt', description: 'Huit fonctions dans une seule marketplace : réserver des créateurs, diffuser en direct, retrouver ses photos par IA, vendre des moments, créer des livres souvenirs et gérer ses événements.',
  h1: 'Une molette pour *tout*.', line: 'Tournez-la et voyez ce que Connekyt fait pour les créateurs, les organisateurs et ceux qui célèbrent avec eux.',
  dial: 'Fonctions. Tournez la molette.', open: 'Voir comment ça marche', all: 'Les _huit_, en bref.', other: 'Tournez vers *autre chose*.', stop: 'Arrêter la molette', start: 'Laisser tourner la molette', crumb: 'Fonctions',
  names: {
    book: 'Réserver un créateur',
    live: 'Diffusion en direct',
    find: 'Retrouver ses photos (IA)',
    sell: 'Vendre des moments',
    memory: 'Livre souvenir numérique',
    wishes: 'Vœux souvenirs',
    events: 'Gestion d’événements',
    work: 'Espace créateur',
  },
  lines: {
    book: 'Du vrai travail, de vrais prix et des dates libres. Puis réservez le photographe ou le vidéaste qui voit votre journée comme vous.',
    live: 'Diffusez votre événement depuis un téléphone ou une caméra. Ceux qui ne peuvent pas venir regardent du canapé, écrivent, et envoient vœux et cadeaux.',
    find: 'Des centaines de photos d’un même événement, et vous êtes sur douze d’entre elles. La recherche de visage les sort en un instant.',
    sell: 'La photo que personne n’a commandée est peut-être celle que quelqu’un cherche. Mettez-y un prix et laissez-la se faire trouver.',
    memory: 'Choisissez les photos qui racontent l’histoire. Votre photographe termine le livre, et il revient avec des pages qui se tournent.',
    wishes: 'Les invités scannent un code et laissent une carte ou une vidéo, de près ou de loin. Vous gardez leur voix de ce jour-là.',
    events: 'Une page pour votre événement, un code pour vos invités, et tout le reste au même endroit.',
    work: 'Réservations, contrats, albums, ventes et versements sont sur un seul bureau, pour que vous retourniez derrière l’objectif.',
  },
};
const es: Short = {
  title: 'Todo lo que hace Connekyt', description: 'Ocho funciones en un solo marketplace: reservar creadores, emitir en directo, encontrar fotos con IA, vender momentos, crear libros de recuerdos y gestionar tus eventos.',
  h1: 'Un dial para *todo*.', line: 'Gíralo y mira lo que Connekyt hace por los creadores, los organizadores y quienes celebran con ellos.',
  dial: 'Funciones. Gira el dial.', open: 'Ver cómo funciona', all: 'Las _ocho_, en breve.', other: 'Gira hacia *otra cosa*.', stop: 'Parar el dial', start: 'Dejar girar el dial', crumb: 'Funciones',
  names: {
    book: 'Reservar creadores',
    live: 'Emisión en directo',
    find: 'Encontrar fotos (IA)',
    sell: 'Vender momentos',
    memory: 'Libro de recuerdos digital',
    wishes: 'Deseos para recordar',
    events: 'Gestión de eventos',
    work: 'Espacio del creador',
  },
  lines: {
    book: 'Trabajo real, precios reales y fechas libres. Luego reserva a quien ve tu día como tú lo ves.',
    live: 'Emite tu evento desde un teléfono o una cámara. Quien no puede viajar lo ve desde el sofá, escribe y envía deseos y regalos.',
    find: 'Cientos de fotos de un evento, y tú sales en doce. La búsqueda facial saca esas doce en un momento.',
    sell: 'La foto que nadie encargó puede ser la que alguien está buscando. Ponle precio y deja que la encuentren.',
    memory: 'Elige las fotos que cuentan la historia. Tu fotógrafo termina el libro, y vuelve con páginas que se pasan.',
    wishes: 'Los invitados escanean un código y dejan una tarjeta o un vídeo, de cerca o de lejos. Tú guardas cómo sonaban ese día.',
    events: 'Una página para tu evento, un código para tus invitados y todo lo demás en un solo lugar.',
    work: 'Reservas, contratos, álbumes, ventas y cobros están en una sola mesa, para que vuelvas detrás de la cámara.',
  },
};
export const SHORT: Record<'en' | 'fr' | 'es', Short> = { en, fr, es };
