'use client';
import { useLanguage } from '@/app/providers/LanguageProvider';

/** The words of "Connect a TV" and of "Watch on TV" in the live room. */
const en = {
  title: 'Your phone is the *remote*.', ready: 'Your TV is *waiting*.', done: 'It is *connected*.',
  line: 'Open tv.connekyt.com on your TV, choose Use your phone, and write the six characters it shows. Or point your camera at it.', check: 'Is this the code on the TV in front of you? Connect only a TV you can see.', next: 'Choose what the TV should show. You can come back here any time.',
  code: 'The code on your TV', name: 'Name of this TV', names: ['Living room', 'Bedroom', 'Office'], own: 'Another name', go: 'Connect this TV', sign: 'Sign in and connect', signWhy: 'The TV gets its own sign-in. You come straight back here.', going: 'One moment', other: 'Write another code', another: 'Connect another TV',
  screen: 'Write the code', welcome: (n: string) => (n ? `Welcome, ${n}` : 'Welcome'), old: 'This code has run out. Your TV already shows a new one.', wrong: 'We do not know this code. Look at your TV again.', short: 'The code has six characters.', fail: 'That did not work. Please try again in a moment.',
  tvs: 'Send it to *your TV*', which: 'Your TVs', on: 'On', off: 'Not on', show: 'Show on TV', shown: (tv: string) => `It opens on ${tv}. Keep the TV on.`, none: 'No event is live or planned right now.', live: 'Live now', all: 'All events', deviceDefault: 'Smart TV',
  watch: 'Watch on TV', close: 'Close', finding: 'Finding your TVs', sending: 'Sending to your TV', choose: 'Choose another TV', again: 'Try again', noTv: 'No TV is connected yet. Open tv.connekyt.com on your TV and connect it with your phone.', connect: 'Connect a TV',
};
const fr: typeof en = {
  title: 'Votre téléphone est la *télécommande*.', ready: 'Votre télé vous *attend*.', done: 'C’est *connecté*.',
  line: 'Ouvrez tv.connekyt.com sur votre télé, choisissez Utiliser mon téléphone et écrivez les six caractères affichés. Ou visez-les avec l’appareil photo.', check: 'Est-ce le code de la télé devant vous ? Ne connectez qu’une télé que vous voyez.', next: 'Choisissez ce que la télé doit montrer. Vous pouvez revenir ici à tout moment.',
  code: 'Le code sur votre télé', name: 'Nom de cette télé', names: ['Salon', 'Chambre', 'Bureau'], own: 'Un autre nom', go: 'Connecter cette télé', sign: 'Se connecter et continuer', signWhy: 'La télé reçoit sa propre connexion. Vous revenez directement ici.', going: 'Un instant', other: 'Écrire un autre code', another: 'Connecter une autre télé',
  screen: 'Écrivez le code', welcome: (n) => (n ? `Bienvenue, ${n}` : 'Bienvenue'), old: 'Ce code a expiré. Votre télé en montre déjà un nouveau.', wrong: 'Nous ne connaissons pas ce code. Regardez encore votre télé.', short: 'Le code a six caractères.', fail: 'Cela n’a pas marché. Réessayez dans un instant.',
  tvs: 'Envoyez-le sur *votre télé*', which: 'Vos télés', on: 'Allumée', off: 'Éteinte', show: 'Montrer sur la télé', shown: (tv) => `Il s’ouvre sur ${tv}. Laissez la télé allumée.`, none: 'Aucun événement en direct ou prévu pour le moment.', live: 'En direct', all: 'Tous les événements', deviceDefault: 'Smart TV',
  watch: 'Regarder sur la télé', close: 'Fermer', finding: 'Nous cherchons vos télés', sending: 'Envoi vers votre télé', choose: 'Choisir une autre télé', again: 'Réessayer', noTv: 'Aucune télé connectée. Ouvrez tv.connekyt.com sur votre télé et connectez-la avec votre téléphone.', connect: 'Connecter une télé',
};
const es: typeof en = {
  title: 'Tu móvil es el *mando*.', ready: 'Tu tele te está *esperando*.', done: 'Ya está *conectada*.',
  line: 'Abre tv.connekyt.com en tu tele, elige Usar mi móvil y escribe los seis caracteres que muestra. O apunta con la cámara.', check: '¿Es este el código de la tele que tienes delante? Conecta solo una tele que puedas ver.', next: 'Elige qué debe mostrar la tele. Puedes volver aquí cuando quieras.',
  code: 'El código de tu tele', name: 'Nombre de esta tele', names: ['Salón', 'Dormitorio', 'Oficina'], own: 'Otro nombre', go: 'Conectar esta tele', sign: 'Iniciar sesión y conectar', signWhy: 'La tele recibe su propia sesión. Vuelves aquí directamente.', going: 'Un momento', other: 'Escribir otro código', another: 'Conectar otra tele',
  screen: 'Escribe el código', welcome: (n) => (n ? `Hola, ${n}` : 'Hola'), old: 'Este código ha caducado. Tu tele ya muestra uno nuevo.', wrong: 'No conocemos este código. Mira otra vez tu tele.', short: 'El código tiene seis caracteres.', fail: 'No ha funcionado. Inténtalo otra vez en un momento.',
  tvs: 'Envíalo a *tu tele*', which: 'Tus teles', on: 'Encendida', off: 'Apagada', show: 'Mostrar en la tele', shown: (tv) => `Se abre en ${tv}. Deja la tele encendida.`, none: 'Ahora no hay eventos en directo ni previstos.', live: 'En directo', all: 'Todos los eventos', deviceDefault: 'Smart TV',
  watch: 'Ver en la tele', close: 'Cerrar', finding: 'Buscando tus teles', sending: 'Enviando a tu tele', choose: 'Elegir otra tele', again: 'Intentar otra vez', noTv: 'Todavía no hay ninguna tele conectada. Abre tv.connekyt.com en tu tele y conéctala con el móvil.', connect: 'Conectar una tele',
};
export const TV_WORDS = { en, fr, es };
export const useTvCopy = () => { const { locale } = useLanguage(); return TV_WORDS[locale as keyof typeof TV_WORDS] ?? en; };
