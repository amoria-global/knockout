/**
 * The words of the Hall of Fame. English is the original and its type is the rule for the others. Say only what can be shown: an earlier
 * version spoke of thousands of viewers and of art gone viral, and nothing we hold proves either. No numbers of viewers stand here.
 */
const en = {
  meta: { title: 'Hall of Fame: Umudende 2026 and Our Official Partners', description: 'The moments and partners honoured by Connekyt: the Umudende concert of Jules Sentore at Kigali Universe, and Igihe, our official media partner.', crumb: 'Hall of Fame' },
  title: 'Hall of *Fame*', line: 'A place on this wall cannot be bought. It is given to moments and partners that carry Rwandan culture forward with us.',
  move: 'Move the light across the wall.', touch: 'Touch the wall to move the light.', wall: 'The wall of the Hall of Fame',
  hung: { moment: ['Umudende 2026', 'The first milestone'], partner: ['Igihe', 'Media and press'], free: ['An open place', 'See your name here'] } as Record<'moment' | 'partner' | 'free', [string, string]>,
  moment: {
    title: 'Umudende *2026*', by: 'Jules Sentore, with Masamba Intore', where: 'Kigali Universe, 29 May 2026',
    lead: 'Jules Sentore brought his album Umudende to the stage, with Masamba Intore beside him. Gakondo, the traditional music of Rwanda, filled the hall and was streamed live on Connekyt.',
    alt: 'Jules Sentore singing on stage, in a long cloak and strings of beads, in black and white',
    name: 'What the name _means_.', nameLine: 'In old Rwanda, the umudende was a necklace of iron with small bells. A warrior received it for bravery. The album, the concert and the first place in this hall carry its name.',
    note: 'Our own impression of one, not a museum piece. Pull it to the side, or ring it.', ring: 'Ring the bells', still: 'An iron necklace with six small bells',
    why: [
      { name: 'Gakondo went on air', text: 'The ingoma drums, the dancers and the stories of a Kigali stage were also streamed for people who could not be there.' },
      { name: 'Tradition met tomorrow', text: 'Old Rwandan poetry stood beside the sound of today. Keeping a culture does not mean keeping it still.' },
      { name: 'One stage, two generations', text: 'Elders of Rwandan music and younger artists shared one evening, and the flame was passed on.' },
    ],
    quote: 'Culture is not a relic of the past. It is a living force that can inspire the future.', event: 'See the event',
  },
  partner: {
    title: 'Where Rwanda _reads first_.', kind: 'Official media partner', line: 'Igihe is a leading news platform of Rwanda, and the one partner we have for media and press.', said: 'Connekyt events, now featured where Rwanda reads first.',
    site: 'Visit igihe.com', insta: 'Instagram', logo: 'Logo of Igihe',
  },
  free: {
    title: 'This place is *open*.', line: 'We take one brand in each field, so a partner never hangs beside a competitor. Write your name and see how it looks.',
    label: 'Name of your brand', sample: 'Your Brand', field: 'Your field', taken: 'Taken by Igihe', partner: 'Official partner',
    fields: ['Media and press', 'Banking', 'Telecom', 'Travel', 'Hotels', 'Food and drink', 'Fashion and beauty', 'Cameras'],
    go: 'Talk to us', note: 'Nothing is sent yet. You write to us on the next page.',
    subject: (n: string) => `Partnership: ${n}`, message: (n: string, f: string) => `Hello, I would like to talk about a partnership between ${n} and Connekyt (${f}).`,
  },
  how: {
    title: 'Never _for sale_.', steps: [['We talk', 'It begins with a conversation about your brand and what you want to do with us.'], ['We look closely', 'Our team checks that the brand is what it says and that our values fit.'], ['Your name goes up', 'With your logo, your story and your links, where clients, creators and guests can see it.']] as [string, string][],
  },
  ask: {
    title: 'Good to _know_.', more: 'Ask us something else',
    faq: [
      { q: 'What is the Connekyt Hall of Fame?', a: 'A public page where we honour the partners who stand with Connekyt and the events that meant something to Rwandan culture.' },
      { q: 'Can a place be bought?', a: 'No. A place is never paid for. Our team decides.' },
      { q: 'What does one brand in each field mean?', a: 'We have only one partner for each kind of business. As long as that partner is with us, no competitor hangs here.' },
      { q: 'How does a brand become a partner?', a: 'Write to us. We talk, we check that it fits, and then your name goes up on the wall.' },
      { q: 'What does a partner get?', a: 'A place on this page with its logo, its story and links to its website and social pages.' },
      { q: 'How does an event get in?', a: 'We choose events that carried culture forward. If you know one that belongs here, tell us.' },
    ],
  },
};
export type HallCopy = typeof en;

const fr: HallCopy = {
  meta: { title: 'Panthéon : Umudende 2026 et nos partenaires officiels', description: 'Les moments et partenaires honorés par Connekyt : le concert Umudende de Jules Sentore au Kigali Universe, et Igihe, notre partenaire média officiel.', crumb: 'Panthéon' },
  title: 'Le *Panthéon*', line: 'Une place sur ce mur ne s’achète pas. Elle revient aux moments et aux partenaires qui font avancer la culture rwandaise avec nous.',
  move: 'Promenez la lumière sur le mur.', touch: 'Touchez le mur pour déplacer la lumière.', wall: 'Le mur du Panthéon',
  hung: { moment: ['Umudende 2026', 'Le premier grand moment'], partner: ['Igihe', 'Médias et presse'], free: ['Cette place est libre', 'Voyez-y votre nom'] },
  moment: {
    title: 'Umudende *2026*', by: 'Jules Sentore, avec Masamba Intore', where: 'Kigali Universe, 29 mai 2026',
    lead: 'Jules Sentore a porté son album Umudende sur scène, avec Masamba Intore à ses côtés. Le gakondo, la musique traditionnelle du Rwanda, a rempli la salle et a été diffusé en direct sur Connekyt.',
    alt: 'Jules Sentore chante sur scène, en longue cape et colliers de perles, en noir et blanc',
    name: 'Ce que le nom _veut dire_.', nameLine: 'Dans l’ancien Rwanda, l’umudende était un collier de fer orné de petites cloches. Un guerrier le recevait pour sa bravoure. L’album, le concert et la première place de ce Panthéon portent son nom.',
    note: 'Notre propre interprétation, pas une pièce de musée. Tirez-le sur le côté, ou faites-le sonner.', ring: 'Faire sonner les cloches', still: 'Un collier de fer avec six petites cloches',
    why: [
      { name: 'Le gakondo en direct', text: 'Les tambours ingoma, les danseurs et les récits d’une scène de Kigali ont aussi été diffusés pour ceux qui ne pouvaient pas venir.' },
      { name: 'La tradition a rencontré demain', text: 'La poésie rwandaise ancienne a côtoyé les sons d’aujourd’hui. Garder une culture, ce n’est pas la figer.' },
      { name: 'Une scène, deux générations', text: 'Des aînés de la musique rwandaise et de plus jeunes artistes ont partagé une soirée, et la flamme est passée.' },
    ],
    quote: 'La culture n’est pas une relique du passé. C’est une force vivante qui peut inspirer l’avenir.', event: 'Voir l’événement',
  },
  partner: {
    title: 'Là où le Rwanda _lit d’abord_.', kind: 'Partenaire média officiel', line: 'Igihe est une grande plateforme d’information du Rwanda, et notre seul partenaire pour les médias et la presse.', said: 'Les événements Connekyt, désormais là où le Rwanda lit d’abord.',
    site: 'Visiter igihe.com', insta: 'Instagram', logo: 'Logo d’Igihe',
  },
  free: {
    title: 'Cette place est *libre*.', line: 'Nous prenons une seule marque par domaine, un partenaire n’est donc jamais à côté d’un concurrent. Écrivez votre nom et voyez l’effet.',
    label: 'Nom de votre marque', sample: 'Votre Marque', field: 'Votre domaine', taken: 'Pris par Igihe', partner: 'Partenaire officiel',
    fields: ['Médias et presse', 'Banque', 'Télécoms', 'Voyage', 'Hôtels', 'Restauration', 'Mode et beauté', 'Appareils photo'],
    go: 'Parlons-en', note: 'Rien n’est encore envoyé. Vous nous écrivez à la page suivante.',
    subject: (n) => `Partenariat : ${n}`, message: (n, f) => `Bonjour, je souhaite parler d’un partenariat entre ${n} et Connekyt (${f}).`,
  },
  how: {
    title: 'Jamais _à vendre_.', steps: [['Nous parlons', 'Tout commence par une conversation sur votre marque et ce que vous voulez faire avec nous.'], ['Nous regardons de près', 'Notre équipe vérifie que la marque est bien ce qu’elle dit et que nos valeurs s’accordent.'], ['Votre nom est accroché', 'Avec votre logo, votre histoire et vos liens, là où clients, créateurs et invités peuvent le voir.']],
  },
  ask: {
    title: 'Bon à _savoir_.', more: 'Nous poser une autre question',
    faq: [
      { q: 'Qu’est-ce que le Panthéon de Connekyt ?', a: 'Une page publique où nous honorons les partenaires de Connekyt et les événements qui ont compté pour la culture rwandaise.' },
      { q: 'Peut-on acheter une place ?', a: 'Non. Une place ne se paie jamais. C’est notre équipe qui décide.' },
      { q: 'Que veut dire une seule marque par domaine ?', a: 'Nous n’avons qu’un partenaire par type d’activité. Tant qu’il est avec nous, aucun concurrent n’est accroché ici.' },
      { q: 'Comment une marque devient-elle partenaire ?', a: 'Écrivez-nous. Nous parlons, nous vérifions que cela convient, puis votre nom est accroché au mur.' },
      { q: 'Que reçoit un partenaire ?', a: 'Une place sur cette page, avec son logo, son histoire et les liens vers son site et ses réseaux.' },
      { q: 'Comment un événement entre-t-il ici ?', a: 'Nous choisissons des événements qui ont fait avancer la culture. Si vous en connaissez un qui a sa place ici, dites-le-nous.' },
    ],
  },
};

const es: HallCopy = {
  meta: { title: 'Salón de la Fama: Umudende 2026 y nuestros socios oficiales', description: 'Los momentos y socios que honra Connekyt: el concierto Umudende de Jules Sentore en Kigali Universe, e Igihe, nuestro socio oficial de medios.', crumb: 'Salón de la Fama' },
  title: 'Salón de la *Fama*', line: 'Un lugar en este muro no se compra. Se da a los momentos y socios que llevan adelante la cultura ruandesa con nosotros.',
  move: 'Pasea la luz por el muro.', touch: 'Toca el muro para mover la luz.', wall: 'El muro del Salón de la Fama',
  hung: { moment: ['Umudende 2026', 'El primer gran momento'], partner: ['Igihe', 'Medios y prensa'], free: ['Este lugar está libre', 'Mira aquí tu nombre'] },
  moment: {
    title: 'Umudende *2026*', by: 'Jules Sentore, con Masamba Intore', where: 'Kigali Universe, 29 de mayo de 2026',
    lead: 'Jules Sentore llevó su álbum Umudende al escenario, con Masamba Intore a su lado. El gakondo, la música tradicional de Ruanda, llenó la sala y se emitió en directo en Connekyt.',
    alt: 'Jules Sentore canta en el escenario, con una capa larga y collares de cuentas, en blanco y negro',
    name: 'Lo que el nombre _significa_.', nameLine: 'En la antigua Ruanda, el umudende era un collar de hierro con pequeñas campanas. Un guerrero lo recibía por su valentía. El álbum, el concierto y el primer lugar de este salón llevan su nombre.',
    note: 'Es nuestra propia interpretación, no una pieza de museo. Tira de él hacia un lado o hazlo sonar.', ring: 'Hacer sonar las campanas', still: 'Un collar de hierro con seis pequeñas campanas',
    why: [
      { name: 'El gakondo, en directo', text: 'Los tambores ingoma, los bailarines y los relatos de un escenario de Kigali también se emitieron para quienes no podían estar allí.' },
      { name: 'La tradición se encontró con el mañana', text: 'La antigua poesía ruandesa estuvo junto al sonido de hoy. Cuidar una cultura no es dejarla quieta.' },
      { name: 'Un escenario, dos generaciones', text: 'Maestros de la música ruandesa y artistas más jóvenes compartieron una noche, y la llama pasó de unos a otros.' },
    ],
    quote: 'La cultura no es una reliquia del pasado. Es una fuerza viva que puede inspirar el futuro.', event: 'Ver el evento',
  },
  partner: {
    title: 'Donde Ruanda _lee primero_.', kind: 'Socio oficial de medios', line: 'Igihe es una gran plataforma de noticias de Ruanda, y nuestro único socio para medios y prensa.', said: 'Los eventos de Connekyt, ahora donde Ruanda lee primero.',
    site: 'Visitar igihe.com', insta: 'Instagram', logo: 'Logotipo de Igihe',
  },
  free: {
    title: 'Este lugar está *libre*.', line: 'Aceptamos una sola marca por sector, así un socio nunca está junto a un competidor. Escribe tu nombre y mira cómo queda.',
    label: 'Nombre de tu marca', sample: 'Tu Marca', field: 'Tu sector', taken: 'Lo tiene Igihe', partner: 'Socio oficial',
    fields: ['Medios y prensa', 'Banca', 'Telecomunicaciones', 'Viajes', 'Hoteles', 'Comida y bebida', 'Moda y belleza', 'Cámaras'],
    go: 'Hablemos', note: 'Todavía no se envía nada. Nos escribes en la página siguiente.',
    subject: (n) => `Colaboración: ${n}`, message: (n, f) => `Hola, me gustaría hablar de una colaboración entre ${n} y Connekyt (${f}).`,
  },
  how: {
    title: 'Nunca _se vende_.', steps: [['Hablamos', 'Todo empieza con una conversación sobre tu marca y lo que quieres hacer con nosotros.'], ['Miramos de cerca', 'Nuestro equipo comprueba que la marca es lo que dice y que nuestros valores encajan.'], ['Tu nombre se cuelga', 'Con tu logotipo, tu historia y tus enlaces, donde clientes, creadores e invitados pueden verlo.']],
  },
  ask: {
    title: 'Bueno _saberlo_.', more: 'Hacernos otra pregunta',
    faq: [
      { q: '¿Qué es el Salón de la Fama de Connekyt?', a: 'Una página pública donde honramos a los socios de Connekyt y a los eventos que significaron algo para la cultura ruandesa.' },
      { q: '¿Se puede comprar un lugar?', a: 'No. Un lugar nunca se paga. Lo decide nuestro equipo.' },
      { q: '¿Qué significa una marca por sector?', a: 'Tenemos un solo socio para cada tipo de negocio. Mientras esté con nosotros, ningún competidor cuelga aquí.' },
      { q: '¿Cómo se hace socia una marca?', a: 'Escríbenos. Hablamos, comprobamos que encaja y tu nombre se cuelga en el muro.' },
      { q: '¿Qué recibe un socio?', a: 'Un lugar en esta página con su logotipo, su historia y enlaces a su web y sus redes.' },
      { q: '¿Cómo entra un evento?', a: 'Elegimos eventos que llevaron la cultura adelante. Si conoces uno que merece estar aquí, dínoslo.' },
    ],
  },
};
export const HALL: Record<'en' | 'fr' | 'es', HallCopy> = { en, fr, es };
