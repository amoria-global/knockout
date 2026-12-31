'use client';
import { useContext } from 'react';
import { LanguageContext } from '../providers/LanguageProvider';
import { allAsMoments, isWedding, lookOf, type Look, type Named } from '@/lib/wishes/naming';
import { useLook, useMoments } from '@/lib/wishes/Say';
import { HEARTFELT_LINE } from '@/lib/wishes/wishPage';

export type Way = 'card' | 'video' | 'invite';

const en = {
  title: 'Send your *love*', titleLive: 'They can see it *now*', line: 'Your wish goes up on the big screen during the event, once the host says yes.', heart: HEARTFELT_LINE,
  ways: { card: ['Write a card', 'Your words, beautifully set'], video: ['Record a video', '90 seconds with your face and voice'], invite: ['Invite loved ones', 'Those who cannot come'] } as Record<Way, [string, string]>,
  hero: 'Send a wish',
  name: 'Your name', nameHint: 'So they know who it is from', message: 'Your message', messageHint: 'Write from the heart...', sample: 'Your words appear here', ideas: 'Need words? Take these.', count: (n: number) => `${n} of 500`,
  other: (n: number) => `Choose card design ${n}`, designs: 'All the cards for this event', look: 'See my card', cardNote: 'You see the finished card before anything is sent. You can add your own photo too.',
  caption: 'A few words with it (if you like)', open: 'Open the camera', videoNote: 'Crowns, roses, golden light, the event behind you. We sign it with your name.', sending: (n: number) => `Sending your video, ${n} %`, stay: 'Please keep this page open.', kept: 'Your video is still here.', again: 'Send it again', drop: 'Remove it',
  sent: ['Your video is on its *way*', 'The host sees it first, then it can go up on the screen.'], next: 'Now invite someone', more: 'Send another', show: ['Show it on the event screen', 'Once the host says yes.', 'Only the host will see it.'],
  inviteNote: 'They open the link or scan the code, see this event, and send their wish. They need no account.', share: 'Share the link', copy: 'Copy the link', copied: 'Copied. Paste it anywhere.', noCopy: 'We could not copy it. Press and hold the link to copy it.', save: 'Save the QR code', saved: 'The QR code is saved.', noSave: 'We could not save it. Please try again.', qr: 'QR code of the wish link',
  shareTitle: (t: string) => `Send a wish · ${t}`, shareText: (t: string) => `${t}: send a wish or a video, wherever you are.`,
  need: { name: 'Please write your name first.', message: 'Please write your message first.' },
  fail: { off: 'The host has turned off wish invites for this event.', closed: 'Wishes are closed for this event.', fast: 'That was very quick. Please wait a moment and try again.', size: 'The video did not get through. Please try a shorter one.', words: 'Please leave out emails, phone numbers and links.', line: 'The connection was lost. Your video is kept, please try again.', other: 'It could not be sent. Please try again.' },
  // the page a shared link opens
  invited: (n: string) => `${n} invited you to send a wish for this event.`, soon: 'Coming up', on: 'Happening now', closed: 'Wishes for this event are closed', gone: 'This event is not available right now.', view: 'View event', browse: 'See all events',
  // the steps of a card
  steps: {
    choose: 'Choose your card', chooseLine: 'Each one carries this event', loading: 'Laying out the cards', back: 'Back to the cards', close: 'Close', preview: 'Your card', change: 'Another design', tabs: { recommended: 'For this event', elegant: 'Elegant', classic: 'Classic', modern: 'Modern', african: 'African', festive: 'Festive' } as Record<string, string>,
    photo: 'The photo on your card', mine: 'Your own photo is on it.', theirs: 'The event photo is on it. You can put a clear photo of you together instead (at least 800 x 640).', add: 'Use my own photo', adding: 'Adding it...', swap: 'Change my photo', event: 'Use the event photo',
    send: 'Send this card', busy: 'Sending...', screen: 'Show it on the event screen', screenYes: 'Once the host says yes.', screenNo: 'Only the host will see it.', publicNote: 'It goes up on the event screen once the host says yes.', privateNote: 'Only the host will see this card.',
    sent: 'Your card is on its *way*', sentPublic: 'It goes up on the event screen and the live stream once the host says yes.', another: 'Send another', done: 'Done', noLoad: 'The cards did not load.', noLine: 'The connection was lost. Please try again.', noPhoto: 'We could not add that photo. Please try another one.',
  },
};
export type WishWords = typeof en;

const fr: WishWords = {
  title: 'Envoyez votre *amour*', titleLive: 'Ils le voient *maintenant*', line: 'Votre vœu s’affiche sur le grand écran pendant l’événement, dès que l’hôte dit oui.', heart: 'Certaines personnes que vous aimez ne peuvent pas être là. Invitez-les à envoyer un vœu ou un souvenir : elles partageront ce moment avec vous, où qu’elles soient.',
  ways: { card: ['Écrire une carte', 'Vos mots, joliment présentés'], video: ['Filmer une vidéo', '90 secondes avec votre visage et votre voix'], invite: ['Inviter vos proches', 'Ceux qui ne peuvent pas venir'] },
  hero: 'Envoyer un vœu',
  name: 'Votre nom', nameHint: 'Pour qu’ils sachent de qui il vient', message: 'Votre message', messageHint: 'Écrivez avec le cœur...', sample: 'Vos mots apparaissent ici', ideas: 'Besoin de mots ? Prenez ceux-ci.', count: (n) => `${n} sur 500`,
  other: (n) => `Choisir le modèle ${n}`, designs: 'Toutes les cartes de cet événement', look: 'Voir ma carte', cardNote: 'Vous voyez la carte finie avant l’envoi. Vous pouvez aussi y mettre votre photo.',
  caption: 'Quelques mots avec (si vous voulez)', open: 'Ouvrir la caméra', videoNote: 'Couronnes, roses, lumière dorée, l’événement derrière vous. Nous signons de votre nom.', sending: (n) => `Envoi de votre vidéo, ${n} %`, stay: 'Gardez cette page ouverte.', kept: 'Votre vidéo est toujours ici.', again: 'Renvoyer', drop: 'La retirer',
  sent: ['Votre vidéo est en *route*', 'L’hôte la voit d’abord, puis elle peut passer à l’écran.'], next: 'Invitez quelqu’un', more: 'En envoyer une autre', show: ['L’afficher à l’écran de l’événement', 'Dès que l’hôte dit oui.', 'Seul l’hôte la verra.'],
  inviteNote: 'Ils ouvrent le lien ou scannent le code, voient l’événement et envoient leur vœu. Aucun compte à créer.', share: 'Partager le lien', copy: 'Copier le lien', copied: 'Copié. Collez-le où vous voulez.', noCopy: 'Copie impossible. Appuyez longtemps sur le lien pour le copier.', save: 'Garder le code QR', saved: 'Le code QR est enregistré.', noSave: 'Impossible de l’enregistrer. Réessayez.', qr: 'Code QR du lien pour les vœux',
  shareTitle: (t) => `Envoyez un vœu · ${t}`, shareText: (t) => `${t} : envoyez un vœu ou une vidéo, où que vous soyez.`,
  need: { name: 'Écrivez d’abord votre nom.', message: 'Écrivez d’abord votre message.' },
  fail: { off: 'L’hôte a désactivé les invitations à envoyer un vœu.', closed: 'Les vœux sont clos pour cet événement.', fast: 'C’était très rapide. Attendez un instant et réessayez.', size: 'La vidéo n’est pas passée. Essayez-en une plus courte.', words: 'Sans e-mail, téléphone ni lien, s’il vous plaît.', line: 'La connexion est perdue. Votre vidéo est gardée, réessayez.', other: 'Envoi impossible. Réessayez.' },
  invited: (n) => `${n} vous invite à envoyer un vœu pour cet événement.`, soon: 'Bientôt', on: 'En ce moment', closed: 'Les vœux pour cet événement sont clos', gone: 'Cet événement n’est pas disponible pour le moment.', view: 'Voir l’événement', browse: 'Voir tous les événements',
  steps: {
    choose: 'Choisissez votre carte', chooseLine: 'Chacune porte cet événement', loading: 'Nous posons les cartes', back: 'Retour aux cartes', close: 'Fermer', preview: 'Votre carte', change: 'Un autre modèle', tabs: { recommended: 'Pour cet événement', elegant: 'Élégant', classic: 'Classique', modern: 'Moderne', african: 'Africain', festive: 'Fête' },
    photo: 'La photo de votre carte', mine: 'Votre propre photo y est.', theirs: 'La photo de l’événement y est. Vous pouvez mettre une photo nette de vous ensemble (au moins 800 x 640).', add: 'Mettre ma photo', adding: 'Ajout...', swap: 'Changer ma photo', event: 'Remettre la photo de l’événement',
    send: 'Envoyer cette carte', busy: 'Envoi...', screen: 'L’afficher à l’écran de l’événement', screenYes: 'Dès que l’hôte dit oui.', screenNo: 'Seul l’hôte la verra.', publicNote: 'Elle s’affiche à l’écran dès que l’hôte dit oui.', privateNote: 'Seul l’hôte verra cette carte.',
    sent: 'Votre carte est en *route*', sentPublic: 'Elle passe à l’écran et dans le direct dès que l’hôte dit oui.', another: 'En envoyer une autre', done: 'Terminé', noLoad: 'Les cartes ne se sont pas chargées.', noLine: 'La connexion est perdue. Réessayez.', noPhoto: 'Impossible d’ajouter cette photo. Essayez-en une autre.',
  },
};

const es: WishWords = {
  title: 'Envía tu *cariño*', titleLive: 'Lo ven *ahora*', line: 'Tu deseo sale en la gran pantalla durante el evento, cuando el anfitrión dice que sí.', heart: 'Algunas personas que quieres no pueden estar aquí. Invítalas a enviar un deseo o un recuerdo y compartirán este momento contigo desde donde estén.',
  ways: { card: ['Escribir una tarjeta', 'Tus palabras, con belleza'], video: ['Grabar un vídeo', '90 segundos con tu cara y tu voz'], invite: ['Invitar a los tuyos', 'Los que no pueden venir'] },
  hero: 'Enviar un deseo',
  name: 'Tu nombre', nameHint: 'Para que sepan de quién es', message: 'Tu mensaje', messageHint: 'Escribe con el corazón...', sample: 'Tus palabras aparecen aquí', ideas: '¿Te faltan palabras? Toma estas.', count: (n) => `${n} de 500`,
  other: (n) => `Elegir el diseño ${n}`, designs: 'Todas las tarjetas de este evento', look: 'Ver mi tarjeta', cardNote: 'Ves la tarjeta terminada antes de enviarla. También puedes poner tu foto.',
  caption: 'Unas palabras con él (si quieres)', open: 'Abrir la cámara', videoNote: 'Coronas, rosas, luz dorada, el evento detrás de ti. Lo firmamos con tu nombre.', sending: (n) => `Enviando tu vídeo, ${n} %`, stay: 'Deja esta página abierta.', kept: 'Tu vídeo sigue aquí.', again: 'Enviarlo otra vez', drop: 'Quitarlo',
  sent: ['Tu vídeo va en *camino*', 'El anfitrión lo ve primero y luego puede salir en la pantalla.'], next: 'Ahora invita a alguien', more: 'Enviar otro', show: ['Mostrarlo en la pantalla del evento', 'Cuando el anfitrión diga que sí.', 'Solo lo verá el anfitrión.'],
  inviteNote: 'Abren el enlace o escanean el código, ven el evento y envían su deseo. No necesitan cuenta.', share: 'Compartir el enlace', copy: 'Copiar el enlace', copied: 'Copiado. Pégalo donde quieras.', noCopy: 'No se pudo copiar. Mantén pulsado el enlace para copiarlo.', save: 'Guardar el código QR', saved: 'El código QR está guardado.', noSave: 'No se pudo guardar. Inténtalo otra vez.', qr: 'Código QR del enlace para deseos',
  shareTitle: (t) => `Envía un deseo · ${t}`, shareText: (t) => `${t}: envía un deseo o un vídeo, estés donde estés.`,
  need: { name: 'Escribe primero tu nombre.', message: 'Escribe primero tu mensaje.' },
  fail: { off: 'El anfitrión ha desactivado las invitaciones a enviar deseos.', closed: 'Los deseos están cerrados para este evento.', fast: 'Fue muy rápido. Espera un momento e inténtalo otra vez.', size: 'El vídeo no llegó. Prueba con uno más corto.', words: 'Sin correos, teléfonos ni enlaces, por favor.', line: 'Se perdió la conexión. Tu vídeo está guardado, inténtalo otra vez.', other: 'No se pudo enviar. Inténtalo otra vez.' },
  invited: (n) => `${n} te invita a enviar un deseo para este evento.`, soon: 'Muy pronto', on: 'Ahora mismo', closed: 'Los deseos para este evento están cerrados', gone: 'Este evento no está disponible ahora.', view: 'Ver el evento', browse: 'Ver todos los eventos',
  steps: {
    choose: 'Elige tu tarjeta', chooseLine: 'Cada una lleva este evento', loading: 'Poniendo las tarjetas', back: 'Volver a las tarjetas', close: 'Cerrar', preview: 'Tu tarjeta', change: 'Otro diseño', tabs: { recommended: 'Para este evento', elegant: 'Elegante', classic: 'Clásico', modern: 'Moderno', african: 'Africano', festive: 'Fiesta' },
    photo: 'La foto de tu tarjeta', mine: 'Lleva tu propia foto.', theirs: 'Lleva la foto del evento. Puedes poner una foto clara de ustedes juntos (al menos 800 x 640).', add: 'Usar mi foto', adding: 'Poniéndola...', swap: 'Cambiar mi foto', event: 'Usar la foto del evento',
    send: 'Enviar esta tarjeta', busy: 'Enviando...', screen: 'Mostrarla en la pantalla del evento', screenYes: 'Cuando el anfitrión diga que sí.', screenNo: 'Solo la verá el anfitrión.', publicNote: 'Sale en la pantalla cuando el anfitrión dice que sí.', privateNote: 'Solo el anfitrión verá esta tarjeta.',
    sent: 'Tu tarjeta va en *camino*', sentPublic: 'Sale en la pantalla y en el directo cuando el anfitrión dice que sí.', another: 'Enviar otra', done: 'Listo', noLoad: 'Las tarjetas no cargaron.', noLine: 'Se perdió la conexión. Inténtalo otra vez.', noPhoto: 'No pudimos poner esa foto. Prueba con otra.',
  },
};

const ALL = { en, fr, es };
/** What is said otherwise where no hearts belong: at every event that is no wedding, and more quietly at a farewell. */
type Own = Pick<WishWords, 'title' | 'line' | 'heart' | 'ways' | 'messageHint' | 'videoNote'>;
const LIGHT: Record<keyof typeof ALL, Own> = {
  en: { title: 'Share your *moment*', line: 'It goes up on the event screen once the host says yes.', heart: 'Not everyone can be there. Send them the link, and they share a moment from wherever they are.', messageHint: 'Say it in your own words...', videoNote: 'Good light, a place of your choice behind you, and your name on it.',
    ways: { card: ['Write a card', 'Your words on a card of this event'], video: ['Record a video', '90 seconds with your face and voice'], invite: ['Invite others', 'Everyone who should be part of it'] } },
  fr: { title: 'Partagez votre *moment*', line: 'Il passe à l’écran de l’événement dès que l’hôte dit oui.', heart: 'Tout le monde ne peut pas être là. Envoyez-leur le lien : ils partagent un moment, où qu’ils soient.', messageHint: 'Dites-le avec vos mots...', videoNote: 'Une belle lumière, le décor de votre choix derrière vous, et votre nom dessus.',
    ways: { card: ['Écrire une carte', 'Vos mots sur une carte de l’événement'], video: ['Filmer une vidéo', '90 secondes avec votre visage et votre voix'], invite: ['Inviter', 'Tous ceux qui devraient en être'] } },
  es: { title: 'Comparte tu *momento*', line: 'Sale en la pantalla del evento cuando el anfitrión dice que sí.', heart: 'No todos pueden estar allí. Envíales el enlace y compartirán un momento desde donde estén.', messageHint: 'Dilo con tus palabras...', videoNote: 'Buena luz, el lugar que elijas detrás de ti y tu nombre encima.',
    ways: { card: ['Escribir una tarjeta', 'Tus palabras en una tarjeta del evento'], video: ['Grabar un vídeo', '90 segundos con tu cara y tu voz'], invite: ['Invitar', 'A todos los que deben ser parte'] } },
};
const CALM: Record<keyof typeof ALL, Partial<WishWords>> = {
  en: { title: 'Share a *memory*', hero: 'Share a memory', messageHint: 'Write what you remember...' },
  fr: { title: 'Partagez un *souvenir*', hero: 'Partager un souvenir', messageHint: 'Écrivez ce dont vous vous souvenez...' },
  es: { title: 'Comparte un *recuerdo*', hero: 'Compartir un recuerdo', messageHint: 'Escribe lo que recuerdas...' },
};
/** The words of an event: wishes at a wedding, moments elsewhere (lib/wishes/naming.ts), and those above. Made once for each. */
const MADE = new Map<string, WishWords>();
export const wishWords = (locale?: string | null, moments = false, look: Look = 'love'): WishWords => {
  const short = (locale ?? 'en').slice(0, 2), at = (short in ALL ? short : 'en') as keyof typeof ALL, key = `${at}|${moments}|${look}`, kept = MADE.get(key);
  if (kept) return kept;
  const said = moments ? allAsMoments(ALL[at]) : ALL[at], made = look === 'love' ? said : { ...said, ...LIGHT[at], ...(look === 'calm' ? CALM[at] : {}) };
  MADE.set(key, made);
  return made;
};
/** Works without the language around it too, as in the live composer's tests. {@code own} is for a page that knows its event but stands outside of its Naming. */
export const useWishWords = (own?: Named | null) => { const locale = useContext(LanguageContext)?.locale, around = useMoments(), look = useLook(); return { c: own ? wishWords(locale, !isWedding(own), lookOf(own)) : wishWords(locale, around, look), locale: locale ?? 'en' }; };

/** What the server says about a wish it did not take, in the words of the person. */
export function failure(c: WishWords, message: string, video = false): string {
  if (/turned off wish invites/i.test(message)) return c.fail.off;
  if (/closed for this event|only allowed before/i.test(message)) return c.fail.closed;
  if (/restricted|blocked/i.test(message)) return c.fail.words;
  if (/rate|limit|too fast|too many/i.test(message)) return c.fail.fast;
  if (video && /size|large/i.test(message)) return c.fail.size;
  return message || c.fail.other;
}
export { ALL as WISH_WORDS };
