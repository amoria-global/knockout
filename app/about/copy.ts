'use client';
import { useContext } from 'react';
import { LanguageContext } from '../providers/LanguageProvider';

/**
 * The words of the About page. Only what is true and can be seen on the platform: no numbers of photographers, users or cities, and nobody
 * who does not exist. The mission and the vision are the company's own sentences.
 */
const en = {
  title: 'Born in Kigali, *for everyone*', line: 'Connekyt brings together the people who photograph, the people who celebrate, and the people who could not come.',
  earth: 'The Earth as it looks at this moment, with Kigali marked. Drag it to turn it.', drag: 'This is the Earth right now. Turn it.',
  at: (t: string) => `${t} in Kigali`, hour: 'The time in Kigali', now: 'Back to now', cities: 'See what time it is there', there: (k: string, c: string, t: string, d: string) => `When it is ${k} in Kigali, it is ${t} ${d}in ${c}.`, days: { '-1': 'the evening before, ', '0': '', '1': 'the next day, ' } as Record<string, string>,
  names: { Brussels: 'Brussels', London: 'London', Toronto: 'Toronto', NewYork: 'New York', Dubai: 'Dubai', Johannesburg: 'Johannesburg', Beijing: 'Beijing', Sydney: 'Sydney' } as Record<string, string>,
  far: 'How far away you are',
  begin: ['It *began* here', 'In 2025, in this city, we kept meeting photographers with beautiful work and hardly any tools to show it and live from it. Connekyt started as an answer to them.'],
  dance: ['Then came *the evening*', 'A host books the photographer in one place. One link lets those who are far away watch live on a phone, a computer or a TV, and send something from the heart.', 'See the events'],
  smile: ['And there *you are*', 'One selfie finds the photos you are in. It is free and needs no account, and we delete the selfie when you have your results.', 'Find my photos'],
  what: 'What Connekyt is',
  why: 'What we are *here for*',
  mission: ['Our mission', 'To empower creators and communities through technology that connects people, promotes emotional wellness, and transforms creative work into meaningful global opportunities.'],
  vision: ['Our vision', 'To become Africa’s leading creative connection platform: a place where every memory matters, creativity meets opportunity, and technology brings people closer.'],
  hold: 'Five things we *hold to*',
  values: [
    ['Trust', 'We look at every photographer before anyone can book them. Part of your payment is held until your photos are delivered.'],
    ['Care', 'Your selfie is used to find your photos and then deleted. Private events and private albums are never searched.'],
    ['Excellence', 'You see their real work, their prices and what other clients say before you choose.'],
    ['Growth', 'Photographers keep their work, packages, bookings and earnings in one place, and are paid to mobile money.'],
    ['Innovation', 'One selfie instead of a thousand photos to look through. One phone instead of a television crew.'],
  ] as [string, string][],
  who: 'Who you will *meet* here',
  doors: [
    ['Those who photograph', 'Show your work, set your prices, stream live and get booked.', 'Join as a photographer'],
    ['Those who celebrate', 'A wedding, a concert, a graduation: find who will capture it.', 'Find a photographer'],
    ['Those who remember', 'Find the photos you are in, and keep them.', 'Find my photos'],
  ] as [string, string, string][],
  hello: 'Come and *say hello*', helloLine: 'Connekyt is made by Amoria Global Tech, a company in Kigali. We answer in English and French.', visit: 'Visit us', call: 'Call us', write: 'Write to us', form: 'Send a message',
};
export type AboutWords = typeof en;
const fr: AboutWords = {
  title: 'Né à Kigali, *pour tous*', line: 'Connekyt réunit ceux qui photographient, ceux qui font la fête et ceux qui n’ont pas pu venir.',
  earth: 'La Terre telle qu’elle est en ce moment, avec Kigali. Faites-la glisser pour la tourner.', drag: 'Voici la Terre en ce moment. Tournez-la.',
  at: (t) => `${t} à Kigali`, hour: 'L’heure à Kigali', now: 'Revenir à maintenant', cities: 'Voyez l’heure qu’il est là-bas', there: (k, c, t, d) => `Quand il est ${k} à Kigali, il est ${t} ${d}à ${c}.`, days: { '-1': 'la veille, ', '0': '', '1': 'le lendemain, ' },
  names: { Brussels: 'Bruxelles', London: 'Londres', Toronto: 'Toronto', NewYork: 'New York', Dubai: 'Dubaï', Johannesburg: 'Johannesburg', Beijing: 'Pékin', Sydney: 'Sydney' },
  far: 'La distance qui vous sépare',
  begin: ['Tout a *commencé* ici', 'En 2025, dans cette ville, nous rencontrions sans cesse des photographes au travail magnifique, avec si peu d’outils pour le montrer et en vivre. Connekyt est né pour leur répondre.'],
  dance: ['Puis vient *la soirée*', 'L’hôte réserve son photographe au même endroit. Un seul lien, et ceux qui sont loin regardent en direct sur un téléphone, un ordinateur ou une télé, et envoient un mot du cœur.', 'Voir les événements'],
  smile: ['Et vous *voilà*', 'Un selfie retrouve les photos où vous êtes. C’est gratuit et sans compte, et nous supprimons le selfie dès que vous avez vos résultats.', 'Trouver mes photos'],
  what: 'Ce qu’est Connekyt',
  why: 'Notre *raison d’être*',
  mission: ['Notre mission', 'Donner aux créateurs et à leurs communautés une technologie qui relie les gens, favorise le bien-être et transforme le travail créatif en vraies opportunités dans le monde.'],
  vision: ['Notre vision', 'Devenir la première plateforme de rencontre créative d’Afrique : un lieu où chaque souvenir compte, où la créativité trouve sa chance et où la technologie rapproche les gens.'],
  hold: 'Cinq choses qui nous *tiennent à cœur*',
  values: [
    ['Confiance', 'Nous examinons chaque photographe avant toute réservation. Une partie de votre paiement est retenue jusqu’à la livraison de vos photos.'],
    ['Attention', 'Votre selfie sert à trouver vos photos, puis il est supprimé. Les événements et les albums privés ne sont jamais fouillés.'],
    ['Excellence', 'Vous voyez leur vrai travail, leurs prix et l’avis des autres clients avant de choisir.'],
    ['Croissance', 'Les photographes gardent leur travail, leurs forfaits, leurs réservations et leurs gains au même endroit, payés sur mobile money.'],
    ['Innovation', 'Un selfie au lieu de mille photos à parcourir. Un téléphone au lieu d’une équipe de télévision.'],
  ],
  who: 'Ceux que vous allez *rencontrer*',
  doors: [
    ['Ceux qui photographient', 'Montrez votre travail, fixez vos prix, diffusez en direct et soyez réservé.', 'Devenir photographe'],
    ['Ceux qui font la fête', 'Un mariage, un concert, une remise de diplôme : trouvez qui le capturera.', 'Trouver un photographe'],
    ['Ceux qui se souviennent', 'Retrouvez les photos où vous êtes, et gardez-les.', 'Trouver mes photos'],
  ],
  hello: 'Venez nous *dire bonjour*', helloLine: 'Connekyt est créé par Amoria Global Tech, une entreprise de Kigali. Nous répondons en français et en anglais.', visit: 'Nous rendre visite', call: 'Nous appeler', write: 'Nous écrire', form: 'Envoyer un message',
};
const es: AboutWords = {
  title: 'Nacido en Kigali, *para todos*', line: 'Connekyt reúne a quienes fotografían, a quienes celebran y a quienes no pudieron venir.',
  earth: 'La Tierra tal como está en este momento, con Kigali marcada. Arrástrala para girarla.', drag: 'Así está la Tierra ahora mismo. Gírala.',
  at: (t) => `${t} en Kigali`, hour: 'La hora en Kigali', now: 'Volver a ahora', cities: 'Mira qué hora es allí', there: (k, c, t, d) => `Cuando en Kigali son las ${k}, en ${c} son las ${t}${d}.`, days: { '-1': ' del día anterior', '0': '', '1': ' del día siguiente' },
  names: { Brussels: 'Bruselas', London: 'Londres', Toronto: 'Toronto', NewYork: 'Nueva York', Dubai: 'Dubái', Johannesburg: 'Johannesburgo', Beijing: 'Pekín', Sydney: 'Sídney' },
  far: 'A qué distancia estás',
  begin: ['Aquí *empezó* todo', 'En 2025, en esta ciudad, no dejábamos de conocer a fotógrafos con un trabajo precioso y casi sin herramientas para mostrarlo y vivir de él. Connekyt nació como respuesta.'],
  dance: ['Luego llega *la noche*', 'El anfitrión reserva a su fotógrafo en un solo lugar. Con un enlace, quienes están lejos lo ven en directo en un teléfono, un ordenador o una tele, y envían algo de corazón.', 'Ver los eventos'],
  smile: ['Y ahí *estás tú*', 'Un selfie encuentra las fotos en las que sales. Es gratis y sin cuenta, y borramos el selfie cuando tienes tus resultados.', 'Encontrar mis fotos'],
  what: 'Qué es Connekyt',
  why: 'Para qué *estamos aquí*',
  mission: ['Nuestra misión', 'Dar a los creadores y a sus comunidades una tecnología que conecta a las personas, favorece el bienestar emocional y convierte el trabajo creativo en oportunidades reales en todo el mundo.'],
  vision: ['Nuestra visión', 'Ser la plataforma líder de conexión creativa en África: un lugar donde cada recuerdo importa, la creatividad encuentra su oportunidad y la tecnología acerca a las personas.'],
  hold: 'Cinco cosas en las que *creemos*',
  values: [
    ['Confianza', 'Revisamos a cada fotógrafo antes de que alguien pueda reservarlo. Parte de tu pago se retiene hasta que recibes tus fotos.'],
    ['Cuidado', 'Tu selfie sirve para encontrar tus fotos y luego se borra. Los eventos y álbumes privados nunca se buscan.'],
    ['Excelencia', 'Ves su trabajo real, sus precios y lo que dicen otros clientes antes de elegir.'],
    ['Crecimiento', 'Los fotógrafos tienen su trabajo, paquetes, reservas e ingresos en un solo lugar, y cobran por dinero móvil.'],
    ['Innovación', 'Un selfie en vez de mil fotos que revisar. Un teléfono en vez de un equipo de televisión.'],
  ],
  who: 'A quién vas a *conocer*',
  doors: [
    ['Quienes fotografían', 'Muestra tu trabajo, pon tus precios, emite en directo y recibe reservas.', 'Unirme como fotógrafo'],
    ['Quienes celebran', 'Una boda, un concierto, una graduación: encuentra quién lo capture.', 'Encontrar fotógrafo'],
    ['Quienes recuerdan', 'Encuentra las fotos en las que sales y guárdalas.', 'Encontrar mis fotos'],
  ],
  hello: 'Ven a *saludarnos*', helloLine: 'Connekyt es obra de Amoria Global Tech, una empresa de Kigali. Respondemos en inglés y francés.', visit: 'Visítanos', call: 'Llámanos', write: 'Escríbenos', form: 'Enviar un mensaje',
};
export const ABOUT_WORDS = { en, fr, es };
export function useAbout() { const locale = useContext(LanguageContext)?.locale ?? 'en'; return { c: ABOUT_WORDS[locale.slice(0, 2) as keyof typeof ABOUT_WORDS] ?? en, locale }; }
