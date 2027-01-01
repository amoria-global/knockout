import type { ActiveLocale } from '@/i18n';
import type { Topic } from '@/lib/help/paths';
import type { Where } from './answers';

interface Subject { name: string; /** The heading of its page. */ title: string; line: string; meta: [title: string, description: string] }
interface Copy {
  meta: { title: string; description: string; crumb: string }; title: string; line: string; search: string; holder: string; clear: string; field: string;
  found: (n: number) => string; none: (q: string) => string; noneLine: string; take: string; sharp: string;
  close: string; next: string; helped: string; yes: string; no: string; thanks: string; sorry: string;
  go: Record<Where, string>; subjects: string; all: (n: number) => string; by: Record<Topic, Subject>; methods: string; team: string;
  ask: string; askLine: string; write: string; other: string; center: string; here: string;
}
export const HELP_COPY: Record<ActiveLocale, Copy> = {
  en: {
    meta: { title: 'Help Center | Answers From Connekyt', description: 'Find your photos, book a photographer, pay, get money back, watch a live event or secure your account. Clear answers in English, French and Spanish.', crumb: 'Help Center' },
    title: 'What is still *blurry*?', line: 'Write it in your own words, or point at a question and it comes into focus.', search: 'Search the answers', holder: 'For example: I paid and nothing happened', clear: 'Empty the search', field: 'Questions people ask',
    found: (n) => (n === 1 ? '1 answer is in focus' : `${n} answers are in focus`), none: (q) => `Nothing sharp on “${q}” yet.`, noneLine: 'Ask us. Your words go along, so you do not write them twice.', take: 'Ask the team', sharp: 'In focus',
    close: 'Close the answer', next: 'Next question', helped: 'Is it clear now?', yes: 'Yes', no: 'Not yet', thanks: 'Good. Enjoy your day.', sorry: 'Then let a person explain it.',
    go: { find: 'Find my photos', photographers: 'See the photographers', events: 'See the events', methods: 'Ways to pay in your country', join: 'Create an account', reset: 'Choose a new password', remove: 'Delete my account', app: 'Get the app', contact: 'Write to us', safety: 'Trust and safety', live: 'Steps to go live' },
    subjects: 'Pick your *subject*.', all: (n) => `All ${n} answers`, methods: 'Ways to pay, country by country', team: 'New from the team',
    by: {
      photos: { name: 'Photos and live events', title: 'Your photos, and the *live*.', line: 'Find yourself, open what you bought, and watch from anywhere.', meta: ['Help With Photos and Live Events | Connekyt', 'How to find your photos with a selfie, open an album you bought, join a private stream and send a wish to the hosts on Connekyt.'] },
      booking: { name: 'Booking', title: 'From the first message to the *photos*.', line: 'Choosing, signing, cancelling, and what happens when something is not right.', meta: ['Help With Booking a Photographer | Connekyt', 'How booking works on Connekyt: the contract, the 48 hours, how to cancel and what you get back, when photos arrive, and what to do if they are not right.'] },
      payment: { name: 'Payment', title: 'Where your money *is*.', line: 'When you pay, who holds it, and how it comes back.', meta: ['Help With Payments and Refunds | Connekyt', 'When you pay for a booking, what to do if a payment seems lost, how refunds work, and when the photographer is paid. Mobile Money, Visa and Mastercard.'] },
      'my-account': { name: 'Your account', title: 'In and out, without *trouble*.', line: 'Passwords, codes, languages, the app, and how to leave.', meta: ['Help With Your Account | Connekyt', 'Forgot your password, the code does not arrive, which account you need, how to become a photographer, and how to delete your Connekyt account.'] },
      security: { name: 'Security and privacy', title: 'Only *yours*.', line: 'How to keep others out, and what to do when somebody tries.', meta: ['Security and Privacy Help | Connekyt', 'What to do if somebody is in your account or asks for your code, how to turn on the second step, and who can see a private event on Connekyt.'] },
      'technical-support': { name: 'Going live and technical help', title: 'When it does not *work*.', line: 'A live picture that stops, a page that hangs, and how to stream your event.', meta: ['Live Streaming and Technical Help | Connekyt', 'How to stream your event from a browser or OBS, the right settings for your connection, and what to do when the live picture stops or a page does not load.'] },
    },
    ask: 'Or ask a *person*.', askLine: 'Our team is in Kigali, Monday to Friday, 9:00 to 18:00.', write: 'Write a letter', other: 'Other subjects', center: 'Help Center', here: 'On this page',
  },
  fr: {
    meta: { title: 'Centre d’aide | Les réponses de Connekyt', description: 'Retrouver vos photos, réserver un photographe, payer, être remboursé, suivre un direct ou protéger votre compte. Des réponses claires en trois langues.', crumb: 'Centre d’aide' },
    title: 'Qu’est-ce qui reste *flou* ?', line: 'Écrivez-le avec vos mots, ou visez une question et elle devient nette.', search: 'Chercher dans les réponses', holder: 'Par exemple : j’ai payé et rien ne se passe', clear: 'Vider la recherche', field: 'Les questions que l’on pose',
    found: (n) => (n === 1 ? '1 réponse est nette' : `${n} réponses sont nettes`), none: (q) => `Rien de net sur « ${q} » pour l’instant.`, noneLine: 'Demandez-nous. Vos mots partent avec, vous ne les écrivez pas deux fois.', take: 'Demander à l’équipe', sharp: 'Net',
    close: 'Fermer la réponse', next: 'Question suivante', helped: 'Est-ce clair maintenant ?', yes: 'Oui', no: 'Pas encore', thanks: 'Parfait. Belle journée à vous.', sorry: 'Alors une personne va vous l’expliquer.',
    go: { find: 'Trouver mes photos', photographers: 'Voir les photographes', events: 'Voir les événements', methods: 'Les moyens de payer dans votre pays', join: 'Créer un compte', reset: 'Choisir un nouveau mot de passe', remove: 'Supprimer mon compte', app: 'Obtenir l’application', contact: 'Nous écrire', safety: 'Confiance et sécurité', live: 'Les étapes du direct' },
    subjects: 'Choisissez votre *sujet*.', all: (n) => `Les ${n} réponses`, methods: 'Les moyens de payer, pays par pays', team: 'Nouveau, de l’équipe',
    by: {
      photos: { name: 'Photos et directs', title: 'Vos photos, et le *direct*.', line: 'Vous retrouver, ouvrir ce que vous avez acheté, et regarder de partout.', meta: ['Aide : photos et événements en direct | Connekyt', 'Retrouver vos photos avec un selfie, ouvrir un album acheté, rejoindre un direct privé et envoyer un vœu aux hôtes sur Connekyt.'] },
      booking: { name: 'Réservation', title: 'Du premier message aux *photos*.', line: 'Choisir, signer, annuler, et que faire si quelque chose ne va pas.', meta: ['Aide : réserver un photographe | Connekyt', 'La réservation sur Connekyt : le contrat, les 48 heures, annuler et ce qui vous revient, quand les photos arrivent, et que faire si elles ne vont pas.'] },
      payment: { name: 'Paiement', title: 'Où *est* votre argent.', line: 'Quand vous payez, qui le garde, et comment il revient.', meta: ['Aide : paiements et remboursements | Connekyt', 'Quand payer une réservation, que faire si un paiement semble perdu, les remboursements, et quand le photographe est payé. Mobile Money, Visa, Mastercard.'] },
      'my-account': { name: 'Votre compte', title: 'Entrer et sortir, sans *souci*.', line: 'Mots de passe, codes, langues, l’application, et comment partir.', meta: ['Aide : votre compte | Connekyt', 'Mot de passe oublié, code qui n’arrive pas, quel compte choisir, devenir photographe, et supprimer votre compte Connekyt.'] },
      security: { name: 'Sécurité et vie privée', title: 'Rien qu’à *vous*.', line: 'Garder les autres dehors, et que faire quand quelqu’un essaie.', meta: ['Aide : sécurité et vie privée | Connekyt', 'Que faire si quelqu’un est dans votre compte ou demande votre code, activer la deuxième étape, et qui peut voir un événement privé.'] },
      'technical-support': { name: 'Direct et aide technique', title: 'Quand ça ne *marche* pas.', line: 'Un direct qui s’arrête, une page qui bloque, et comment diffuser votre événement.', meta: ['Aide : direct et technique | Connekyt', 'Diffuser votre événement depuis un navigateur ou OBS, les bons réglages selon votre connexion, et que faire quand le direct s’arrête.'] },
    },
    ask: 'Ou demandez à une *personne*.', askLine: 'Notre équipe est à Kigali, du lundi au vendredi, de 9 h à 18 h.', write: 'Écrire une lettre', other: 'Autres sujets', center: 'Centre d’aide', here: 'Sur cette page',
  },
  es: {
    meta: { title: 'Centro de ayuda | Respuestas de Connekyt', description: 'Encontrar tus fotos, reservar un fotógrafo, pagar, recuperar tu dinero, ver un directo o proteger tu cuenta. Respuestas claras en tres idiomas.', crumb: 'Centro de ayuda' },
    title: '¿Qué sigue *borroso*?', line: 'Escríbelo con tus palabras, o apunta a una pregunta y se enfoca.', search: 'Buscar en las respuestas', holder: 'Por ejemplo: pagué y no pasó nada', clear: 'Vaciar la búsqueda', field: 'Preguntas que nos hacen',
    found: (n) => (n === 1 ? '1 respuesta enfocada' : `${n} respuestas enfocadas`), none: (q) => `Aún nada nítido sobre «${q}».`, noneLine: 'Pregúntanos. Tus palabras van contigo, no las escribes dos veces.', take: 'Preguntar al equipo', sharp: 'Enfocado',
    close: 'Cerrar la respuesta', next: 'Siguiente pregunta', helped: '¿Ya está claro?', yes: 'Sí', no: 'Todavía no', thanks: 'Perfecto. Que tengas un buen día.', sorry: 'Entonces que te lo explique una persona.',
    go: { find: 'Encontrar mis fotos', photographers: 'Ver los fotógrafos', events: 'Ver los eventos', methods: 'Formas de pagar en tu país', join: 'Crear una cuenta', reset: 'Elegir otra contraseña', remove: 'Borrar mi cuenta', app: 'Conseguir la aplicación', contact: 'Escríbenos', safety: 'Confianza y seguridad', live: 'Pasos para el directo' },
    subjects: 'Elige tu *tema*.', all: (n) => `Las ${n} respuestas`, methods: 'Formas de pagar, país por país', team: 'Nuevo, del equipo',
    by: {
      photos: { name: 'Fotos y directos', title: 'Tus fotos, y el *directo*.', line: 'Encontrarte, abrir lo que compraste y mirar desde cualquier lugar.', meta: ['Ayuda con fotos y eventos en directo | Connekyt', 'Encuentra tus fotos con un selfie, abre un álbum comprado, entra en un directo privado y manda un deseo a los anfitriones en Connekyt.'] },
      booking: { name: 'Reservas', title: 'Del primer mensaje a las *fotos*.', line: 'Elegir, firmar, cancelar, y qué hacer si algo no está bien.', meta: ['Ayuda para reservar un fotógrafo | Connekyt', 'Cómo funciona la reserva en Connekyt: el contrato, las 48 horas, cancelar y qué recuperas, cuándo llegan las fotos y qué hacer si no están bien.'] },
      payment: { name: 'Pagos', title: 'Dónde *está* tu dinero.', line: 'Cuándo pagas, quién lo guarda y cómo vuelve.', meta: ['Ayuda con pagos y devoluciones | Connekyt', 'Cuándo se paga una reserva, qué hacer si un pago parece perdido, las devoluciones y cuándo cobra el fotógrafo. Dinero móvil, Visa y Mastercard.'] },
      'my-account': { name: 'Tu cuenta', title: 'Entrar y salir, sin *líos*.', line: 'Contraseñas, códigos, idiomas, la aplicación y cómo irte.', meta: ['Ayuda con tu cuenta | Connekyt', 'Olvidaste la contraseña, el código no llega, qué cuenta necesitas, cómo ser fotógrafo y cómo borrar tu cuenta de Connekyt.'] },
      security: { name: 'Seguridad y privacidad', title: 'Solo *tuyo*.', line: 'Cómo dejar a otros fuera, y qué hacer cuando alguien lo intenta.', meta: ['Ayuda de seguridad y privacidad | Connekyt', 'Qué hacer si alguien está en tu cuenta o te pide un código, cómo activar el segundo paso y quién puede ver un evento privado en Connekyt.'] },
      'technical-support': { name: 'Directo y ayuda técnica', title: 'Cuando no *funciona*.', line: 'Un directo que se para, una página que no carga, y cómo transmitir tu evento.', meta: ['Ayuda técnica y con el directo | Connekyt', 'Cómo transmitir tu evento desde el navegador u OBS, los ajustes para tu conexión, y qué hacer cuando el directo se para o una página no carga.'] },
    },
    ask: 'O pregunta a una *persona*.', askLine: 'Nuestro equipo está en Kigali, de lunes a viernes, de 9:00 a 18:00.', write: 'Escribir una carta', other: 'Otros temas', center: 'Centro de ayuda', here: 'En esta página',
  },
};
