'use client';
import { useLanguage } from '../providers/LanguageProvider';

/** What the live room says when there is no picture to see. Starred words are written by the pen. */
const en = {
  checking: ['One moment, we find *your seat*', 'This takes a second or two.'], soon: ['Your seat is *ready*', 'Stay if you like. It begins here by itself.'], waiting: ['Your seat is *ready*', 'The host has not started yet. It begins here by itself.'],
  starting: ['The picture is *coming*', 'The host is on air. Any second now.'], paused: ['A short *break*', 'The host paused the picture. It goes on here by itself.'], ended: ['That was *lovely*', 'Thank you for being there.'],
  pass: ['This one needs a *pass*', 'Take one in a minute, or open the one you already have.'], code: ['Your *code*, please', 'This event is free. The host gives a code to everybody who is invited.'],
  taken: ['Somebody is in your *seat*', 'Your pass is being used on another device. About a minute after that one stops, you can watch here.'], line: ['The line is *coming back*', 'Your connection dropped for a moment. You do not need to do anything.'], off: ['This event was *cancelled*', 'The organiser called it off.'],
  get: 'Get a pass', have: 'I already have a pass', label: 'The code from your host', go: 'Go in', busy: 'One moment', here: 'Watch here', wish: 'Write a wish', photos: 'Find my photos', rate: 'Tell us how it was', others: 'See other events', event: 'About this event',
  who: { title: 'Who is *watching*?', line: 'Your name stands beside what you write. If you have paid, use the same email and your seat opens.', name: 'Your name', mail: 'Your email', go: 'Continue', close: 'Close', needName: 'Please write your name.', badMail: 'That does not look like an email address.' }, still: 'It is still being used there.',
};
type Copy = typeof en;
const fr: Copy = {
  checking: ['Un instant, nous cherchons *votre place*', 'Cela prend une seconde ou deux.'], soon: ['Votre place est *prête*', 'Restez si vous voulez. Cela commence ici tout seul.'], waiting: ['Votre place est *prête*', 'L’organisateur n’a pas encore commencé. Cela démarre ici tout seul.'],
  starting: ['L’image *arrive*', 'L’organisateur est à l’antenne. D’une seconde à l’autre.'], paused: ['Une petite *pause*', 'L’organisateur a mis l’image en pause. Elle reprend ici toute seule.'], ended: ['C’était *magnifique*', 'Merci d’avoir été là.'],
  pass: ['Il faut un *pass*', 'Prenez-en un en une minute, ou ouvrez celui que vous avez déjà.'], code: ['Votre *code*, s’il vous plaît', 'Cet événement est gratuit. L’organisateur donne un code à chaque invité.'],
  taken: ['Quelqu’un est à *votre place*', 'Votre pass sert sur un autre appareil. Environ une minute après son arrêt, vous pouvez regarder ici.'], line: ['La ligne *revient*', 'Votre connexion s’est coupée un instant. Vous n’avez rien à faire.'], off: ['Cet événement est *annulé*', 'L’organisateur y a renoncé.'],
  get: 'Prendre un pass', have: 'J’ai déjà un pass', label: 'Le code de l’organisateur', go: 'Entrer', busy: 'Un instant', here: 'Regarder ici', wish: 'Écrire un vœu', photos: 'Trouver mes photos', rate: 'Dites-nous comment c’était', others: 'Voir d’autres événements', event: 'À propos de l’événement',
  who: { title: 'Qui *regarde* ?', line: 'Votre nom s’affiche à côté de vos messages. Si vous avez payé, utilisez le même e-mail et votre place s’ouvre.', name: 'Votre nom', mail: 'Votre e-mail', go: 'Continuer', close: 'Fermer', needName: 'Écrivez votre nom.', badMail: 'Cette adresse ne semble pas correcte.' }, still: 'Il sert encore là-bas.',
};
const es: Copy = {
  checking: ['Un momento, buscamos *tu asiento*', 'Tarda uno o dos segundos.'], soon: ['Tu asiento está *listo*', 'Quédate si quieres. Empieza aquí solo.'], waiting: ['Tu asiento está *listo*', 'El anfitrión aún no ha empezado. Empieza aquí solo.'],
  starting: ['La imagen está *llegando*', 'El anfitrión ya está en directo. En cualquier segundo.'], paused: ['Una pequeña *pausa*', 'El anfitrión paró la imagen. Sigue aquí sola.'], ended: ['Fue *precioso*', 'Gracias por estar ahí.'],
  pass: ['Para este hace falta un *pase*', 'Toma uno en un minuto o abre el que ya tienes.'], code: ['Tu *código*, por favor', 'Este evento es gratis. El anfitrión da un código a cada invitado.'],
  taken: ['Hay alguien en *tu asiento*', 'Tu pase se usa en otro dispositivo. Más o menos un minuto después de que pare, puedes verlo aquí.'], line: ['La línea *vuelve*', 'Tu conexión se cortó un momento. No tienes que hacer nada.'], off: ['Este evento se *canceló*', 'El organizador lo suspendió.'],
  get: 'Comprar un pase', have: 'Ya tengo un pase', label: 'El código de tu anfitrión', go: 'Entrar', busy: 'Un momento', here: 'Verlo aquí', wish: 'Escribir un deseo', photos: 'Buscar mis fotos', rate: 'Cuéntanos qué tal', others: 'Ver otros eventos', event: 'Sobre este evento',
  who: { title: '¿Quién está *mirando*?', line: 'Tu nombre aparece junto a lo que escribes. Si pagaste, usa el mismo correo y tu asiento se abre.', name: 'Tu nombre', mail: 'Tu correo', go: 'Continuar', close: 'Cerrar', needName: 'Escribe tu nombre.', badMail: 'Eso no parece un correo.' }, still: 'Allí todavía se está usando.',
};
export const ROOM = { en, fr, es };
export type CurtainKind = 'checking' | 'soon' | 'waiting' | 'starting' | 'paused' | 'ended' | 'pass' | 'code' | 'taken' | 'line' | 'off';
export function useRoomCopy(): Copy { const { locale } = useLanguage(); return ROOM[locale as keyof typeof ROOM] ?? en; }
