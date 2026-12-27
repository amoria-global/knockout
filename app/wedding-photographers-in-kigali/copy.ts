import type { Note } from '../landing/copy';

export interface TownCopy {
  /** For the search result. */
  meta: string; metaLine: (n: number, low: string, mid: string) => string; crumb: string;
  title: string; line: (n: number, low: string, mid: string) => string; lineBare: string; find: string; how: string;
  cost: string; costLine: string; costNote: string; steps: string[]; people: (n: number) => string;
  who: string; all: string; from: string; ask: string; more: (n: number) => string; none: string;
  day: string; dayLine: string; parts: Note[]; agree: string; agreeList: Note[];
  faq: string; questions: (n: number, low: string, mid: string) => { q: string; a: string }[];
}

const en: TownCopy = {
  meta: 'Wedding Photographers in Kigali: Prices and Real Work',
  metaLine: (n, low, mid) => `Compare ${n} approved wedding photographers in Kigali by their own work. Starting prices from ${low}, half of them ${mid} or less.`,
  crumb: 'Photographers',
  title: 'Wedding photographers in *Kigali*',
  line: (n, low, mid) => `${n} approved wedding photographers work in Kigali on Connekyt. Starting prices begin at ${low}, and half of all starting prices in RWF are ${mid} or less.`,
  lineBare: 'Compare approved wedding photographers in Kigali by their own work and prices, then book online.',
  find: 'See all wedding photographers',
  how: 'What it costs',
  cost: 'What does it _cost_?',
  costLine: 'Each picture is one photographer, standing at their own starting price. Choose a price to see who is there.',
  costNote: 'In RWF. Prices are set by the photographers, some per session, some per event or per hour. Always compare what is included.',
  steps: ['Up to 50,000', 'Up to 100,000', 'Up to 200,000', 'Up to 500,000', 'Up to 1 million', 'Over 1 million'],
  people: (n) => (n === 1 ? '1 photographer' : `${n} photographers`),
  who: 'Look at _their work_.',
  all: 'All prices',
  from: 'From',
  ask: 'Price on request',
  more: (n) => `Show all ${n}`,
  none: 'Nobody starts at this price today.',
  day: 'A Rwandan wedding is _several days_ in one.',
  dayLine: 'Tell your photographer which parts you are having and where each one takes place. Moving between them takes time, and it changes the hours you need.',
  parts: [
    { name: 'Gusaba and gukwa', text: 'The two families meet, speak and exchange gifts. Ask for the elders, the dancers and the guests as well as the couple.' },
    { name: 'The civil ceremony', text: 'Formal, and often crowded. Ask your photographer to arrive early and find a place with a clear view.' },
    { name: 'The religious service', text: 'Ask your place of worship what is allowed. Some do not permit flash, or walking near the front.' },
    { name: 'The reception', text: 'Low light, speeches and dancing. If you want film as well as photos, a second person helps most here.' },
  ],
  agree: 'Agree on this _before you book_.',
  agreeList: [
    { name: 'Hours and places', text: 'When the photographer starts, when they leave, and every place in between.' },
    { name: 'What you receive', text: 'How many finished photos, whether a film is included, and whether there is a printed photobook.' },
    { name: 'When it arrives', text: 'How many days after the wedding you will have everything.' },
  ],
  faq: 'Questions couples _ask_',
  questions: (n, low, mid) => [
    { q: 'How much does a wedding photographer cost in Kigali?', a: `${low ? `On Connekyt, starting prices for wedding photographers in Kigali begin at ${low}, and half of all starting prices in RWF are ${mid} or less.` : 'Each photographer sets their own prices, which are shown on their profile.'} The final price depends on the hours, the number of photos and whether film or a photobook is included.` },
    { q: 'How do I pay?', a: 'With MTN MoMo, Airtel Money, Visa or Mastercard. Part of the payment is held until the photographer delivers the photos.' },
    { q: 'Can family abroad watch the wedding?', a: 'Yes, when the photographer offers live streaming. Family can watch on a phone, a computer or a TV and send their wishes while it happens.' },
    { q: 'How do guests get their photos?', a: 'The photographer delivers an album that you can share by link or code. When the album is public, guests can also find their own photos with a selfie.' },
    { q: 'How many wedding photographers can I choose from?', a: `${n ? `${n} approved wedding photographers work in Kigali on Connekyt today. ` : ''}You can see their work, prices and free dates before you book.` },
  ],
};

const fr: TownCopy = {
  meta: 'Photographes de mariage à Kigali : prix et travail réel',
  metaLine: (n, low, mid) => `Comparez ${n} photographes de mariage approuvés à Kigali par leur propre travail. Prix de départ dès ${low}, la moitié à ${mid} ou moins.`,
  crumb: 'Photographes',
  title: 'Photographes de mariage à *Kigali*',
  line: (n, low, mid) => `${n} photographes de mariage approuvés travaillent à Kigali sur Connekyt. Les prix de départ commencent à ${low}, et la moitié des prix de départ en RWF sont de ${mid} ou moins.`,
  lineBare: 'Comparez les photographes de mariage approuvés à Kigali par leur travail et leurs prix, puis réservez en ligne.',
  find: 'Voir tous les photographes de mariage',
  how: 'Combien ça coûte',
  cost: 'Combien _ça coûte_ ?',
  costLine: 'Chaque image est un photographe, placé à son propre prix de départ. Choisissez un prix pour voir qui s’y trouve.',
  costNote: 'En RWF. Les prix sont fixés par les photographes, par séance, par événement ou par heure. Comparez toujours ce qui est inclus.',
  steps: ['Jusqu’à 50 000', 'Jusqu’à 100 000', 'Jusqu’à 200 000', 'Jusqu’à 500 000', 'Jusqu’à 1 million', 'Plus de 1 million'],
  people: (n) => (n === 1 ? '1 photographe' : `${n} photographes`),
  who: 'Regardez _leur travail_.',
  all: 'Tous les prix',
  from: 'Dès',
  ask: 'Prix sur demande',
  more: (n) => `Voir les ${n}`,
  none: 'Personne ne commence à ce prix aujourd’hui.',
  day: 'Un mariage rwandais, c’est _plusieurs fêtes_ en une.',
  dayLine: 'Dites à votre photographe quelles étapes vous prévoyez et où elles ont lieu. Les trajets prennent du temps et changent le nombre d’heures.',
  parts: [
    { name: 'Gusaba et gukwa', text: 'Les deux familles se rencontrent, parlent et échangent des cadeaux. Demandez aussi des photos des aînés, des danseurs et des invités.' },
    { name: 'La cérémonie civile', text: 'Officielle, et souvent pleine de monde. Demandez à votre photographe d’arriver tôt et de trouver une place bien dégagée.' },
    { name: 'La cérémonie religieuse', text: 'Demandez à votre lieu de culte ce qui est permis. Parfois ni flash, ni passage près de l’avant.' },
    { name: 'La réception', text: 'Peu de lumière, des discours et des danses. Si vous voulez aussi un film, c’est ici qu’une deuxième personne aide le plus.' },
  ],
  agree: 'À décider _avant de réserver_.',
  agreeList: [
    { name: 'Les heures et les lieux', text: 'Quand le photographe commence, quand il part, et chaque lieu entre les deux.' },
    { name: 'Ce que vous recevez', text: 'Combien de photos finies, si un film est inclus, et s’il y a un livre photo imprimé.' },
    { name: 'La date de livraison', text: 'Combien de jours après le mariage vous aurez tout.' },
  ],
  faq: 'Les questions _des couples_',
  questions: (n, low, mid) => [
    { q: 'Combien coûte un photographe de mariage à Kigali ?', a: `${low ? `Sur Connekyt, les prix de départ des photographes de mariage à Kigali commencent à ${low}, et la moitié des prix de départ en RWF sont de ${mid} ou moins.` : 'Chaque photographe fixe ses prix, visibles sur son profil.'} Le prix final dépend des heures, du nombre de photos et de la présence d’un film ou d’un livre photo.` },
    { q: 'Comment payer ?', a: 'Avec MTN MoMo, Airtel Money, Visa ou Mastercard. Une partie du paiement est retenue jusqu’à ce que le photographe livre les photos.' },
    { q: 'La famille à l’étranger peut-elle suivre le mariage ?', a: 'Oui, si le photographe propose le direct. La famille regarde sur un téléphone, un ordinateur ou une télé et envoie ses vœux sur le moment.' },
    { q: 'Comment les invités reçoivent-ils leurs photos ?', a: 'Le photographe livre un album que vous partagez par lien ou par code. Si l’album est public, les invités peuvent aussi retrouver leurs photos avec un selfie.' },
    { q: 'Combien de photographes de mariage puis-je comparer ?', a: `${n ? `${n} photographes de mariage approuvés travaillent aujourd’hui à Kigali sur Connekyt. ` : ''}Vous voyez leur travail, leurs prix et leurs dates libres avant de réserver.` },
  ],
};

const es: TownCopy = {
  meta: 'Fotógrafos de bodas en Kigali: precios y trabajo real',
  metaLine: (n, low, mid) => `Compara ${n} fotógrafos de bodas aprobados en Kigali por su propio trabajo. Precios iniciales desde ${low}, la mitad de ${mid} o menos.`,
  crumb: 'Fotógrafos',
  title: 'Fotógrafos de bodas en *Kigali*',
  line: (n, low, mid) => `${n} fotógrafos de bodas aprobados trabajan en Kigali en Connekyt. Los precios iniciales empiezan en ${low}, y la mitad de los precios iniciales en RWF son de ${mid} o menos.`,
  lineBare: 'Compara fotógrafos de bodas aprobados en Kigali por su trabajo y sus precios, y reserva en línea.',
  find: 'Ver todos los fotógrafos de bodas',
  how: 'Cuánto cuesta',
  cost: '¿Cuánto _cuesta_?',
  costLine: 'Cada imagen es un fotógrafo, colocado en su propio precio inicial. Elige un precio para ver quién está ahí.',
  costNote: 'En RWF. Los precios los pone cada fotógrafo, por sesión, por evento o por hora. Compara siempre lo que incluyen.',
  steps: ['Hasta 50.000', 'Hasta 100.000', 'Hasta 200.000', 'Hasta 500.000', 'Hasta 1 millón', 'Más de 1 millón'],
  people: (n) => (n === 1 ? '1 fotógrafo' : `${n} fotógrafos`),
  who: 'Mira _su trabajo_.',
  all: 'Todos los precios',
  from: 'Desde',
  ask: 'Precio a consultar',
  more: (n) => `Ver los ${n}`,
  none: 'Hoy nadie empieza en este precio.',
  day: 'Una boda ruandesa son _varias fiestas_ en una.',
  dayLine: 'Dile a tu fotógrafo qué partes vas a celebrar y dónde es cada una. Ir de un lugar a otro lleva tiempo y cambia las horas que necesitas.',
  parts: [
    { name: 'Gusaba y gukwa', text: 'Las dos familias se reúnen, hablan e intercambian regalos. Pide también fotos de los mayores, los bailarines y los invitados.' },
    { name: 'La ceremonia civil', text: 'Formal, y a menudo llena de gente. Pide a tu fotógrafo que llegue temprano y busque un lugar con buena vista.' },
    { name: 'La ceremonia religiosa', text: 'Pregunta en tu lugar de culto qué se permite. A veces no se puede usar flash ni acercarse al frente.' },
    { name: 'La recepción', text: 'Poca luz, discursos y baile. Si también quieres vídeo, aquí es donde más ayuda una segunda persona.' },
  ],
  agree: 'Acuérdalo _antes de reservar_.',
  agreeList: [
    { name: 'Horas y lugares', text: 'Cuándo empieza el fotógrafo, cuándo se va y cada lugar entre medias.' },
    { name: 'Lo que recibes', text: 'Cuántas fotos terminadas, si incluye vídeo y si hay un fotolibro impreso.' },
    { name: 'Cuándo llega', text: 'Cuántos días después de la boda lo tendrás todo.' },
  ],
  faq: 'Lo que preguntan _las parejas_',
  questions: (n, low, mid) => [
    { q: '¿Cuánto cuesta un fotógrafo de bodas en Kigali?', a: `${low ? `En Connekyt, los precios iniciales de los fotógrafos de bodas en Kigali empiezan en ${low}, y la mitad de los precios iniciales en RWF son de ${mid} o menos.` : 'Cada fotógrafo pone sus precios, que se ven en su perfil.'} El precio final depende de las horas, el número de fotos y si incluye vídeo o fotolibro.` },
    { q: '¿Cómo pago?', a: 'Con MTN MoMo, Airtel Money, Visa o Mastercard. Parte del pago queda retenida hasta que el fotógrafo entrega las fotos.' },
    { q: '¿Puede la familia en el extranjero ver la boda?', a: 'Sí, si el fotógrafo ofrece transmisión en directo. La familia mira en el teléfono, el ordenador o la tele y envía sus deseos en el momento.' },
    { q: '¿Cómo reciben los invitados sus fotos?', a: 'El fotógrafo entrega un álbum que puedes compartir por enlace o código. Si el álbum es público, los invitados también encuentran sus fotos con un selfie.' },
    { q: '¿Entre cuántos fotógrafos de bodas puedo elegir?', a: `${n ? `Hoy trabajan en Kigali ${n} fotógrafos de bodas aprobados en Connekyt. ` : ''}Ves su trabajo, sus precios y sus fechas libres antes de reservar.` },
  ],
};

export const TOWN: Record<'en' | 'fr' | 'es', TownCopy> = { en, fr, es };
export const rwf = (n: number) => `RWF ${n.toLocaleString('en-US')}`;
