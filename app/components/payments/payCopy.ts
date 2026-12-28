'use client';
import { useContext } from 'react';
import { LanguageContext } from '../../providers/LanguageProvider';

/** The words of every payment window. The promises are the ones the platform keeps; docs/PAYMENTS.md says why the unclear end reads the way it does. */
const en = {
  titles: { donation: 'Complete your donation', tip: 'Send a tip', streaming: 'Send a gift', booking: 'Pay for your booking', album_purchase: 'Buy your photos', other: 'Complete your payment' } as Record<string, string>,
  close: 'Close', toPay: 'You pay', gift: 'Gift', payment: 'Payment', donation: 'Donation', total: 'Total', seeIn: 'Show the price in',
  listed: (cur: string, real: string, seen: string) => `The price is set in ${cur}: ${real}. Your phone or bank may show that figure, or its own currency, instead of ${seen}.`,
  heldTitle: 'Connekyt holds this money.', held: 'The photographer is paid only after your event is delivered.', sealed: 'Encrypted and secured by Connekyt',
  how: 'How do you want to pay?', ask: 'A payment waits for your yes', from: 'You pay from', pickCountry: 'Choose your country', change: 'Change', countryHint: 'The country your number belongs to.', searchCountry: 'Search your country', noCountry: 'No country with that name', back: 'Back',
  momo: 'Mobile Money', card: 'Bank card', cards: 'Visa and Mastercard', network: 'Choose your network', off: 'Not available', none: 'There is no way to pay right now. Please try again later.',
  noMomo: (c: string) => `Mobile money is not available in ${c}. You can pay by card, or choose another country above.`, unsure: 'We could not confirm your country. You can pay by card, or choose your country above to see mobile money.', regionCard: 'Mobile money does not work where you are. Please pay by card.',
  number: 'Your mobile money number', numberNote: 'A question to approve the payment comes to this phone. Keep it near you.', cardNote: 'A secure card page opens in a new tab. Come back here afterwards, this window follows along.',
  pay: (m: string) => `Pay ${m}`, toCard: (m: string) => `Go to the card page, ${m}`, goOn: (m: string) => `Continue, ${m}`, starting: 'Starting...',
  blocked: 'Payment is not possible here', blockedLine: 'Payments do not work in your country yet.', seen: (c: string) => `We think you are in ${c}.`,
  checking: 'Checking if you can pay from here...', region: 'This event is not open where you are', regionLine: 'The organizer has limited it to certain countries. If you think this is a mistake, write to the organizer.', otherEvents: 'See other events',
  onPhone: 'Look at your phone', onPhoneLine: (end: string) => (end ? `Approve the payment on the number ending in ${end}. This window follows along by itself.` : 'Approve the payment on your phone. This window follows along by itself.'), onCard: 'Finish on the card page', onCardLine: 'It is open in another tab. This window changes by itself as soon as the payment arrives.', reopen: 'Open the card page again',
  noPrompt: 'Nothing on your phone?', noPromptLine: (m: string) => `Open the mobile money menu and look for a payment that waits for you. Your balance has to cover ${m}.`, waiting: 'Waiting for the answer', ref: 'Reference',
  paid: 'Paid', paidLine: (m: string) => `${m} arrived. We are taking you there.`, thanks: 'Thank you!',
  declined: 'Payment declined', declinedLine: 'The provider said no. You were not charged. Check your balance or pay another way.', again: 'Try a different way',
  unsureEnd: 'Still unconfirmed', unsureEndLine: 'We did not get an answer in time. If you approved it, the money may have left your account, so do not pay again yet.', first: 'Do this first', firstSteps: ['Look on your phone for a message about the payment.', 'Look in your email. We write to you as soon as it arrives.', 'Nothing after a few minutes? Then you can safely start again.'], look: 'Close, I will check my phone and email',
  love: 'Add a little love?', optional: 'Only if you want', loveLine: 'A donation helps families with medical bills, school and food for children.', stays: (m: string) => `Your payment of ${m} stays as it is.`, ownAmount: 'Another amount', amountIn: (c: string) => `Amount in ${c}`, without: 'Not now', give: (m: string) => `Give ${m} and continue`, withIt: 'With your donation',
};
type Copy = typeof en;
const fr: Copy = {
  titles: { donation: 'Terminez votre don', tip: 'Envoyer un pourboire', streaming: 'Envoyer un cadeau', booking: 'Payer votre réservation', album_purchase: 'Acheter vos photos', other: 'Terminez votre paiement' },
  close: 'Fermer', toPay: 'Vous payez', gift: 'Cadeau', payment: 'Paiement', donation: 'Don', total: 'Total', seeIn: 'Voir le prix en',
  listed: (cur, real, seen) => `Le prix est fixé en ${cur} : ${real}. Votre téléphone ou votre banque peut montrer ce montant, ou sa propre monnaie, au lieu de ${seen}.`,
  heldTitle: 'Connekyt garde cet argent.', held: 'Le photographe est payé seulement après la livraison.', sealed: 'Chiffré et sécurisé par Connekyt',
  how: 'Comment voulez-vous payer ?', ask: 'Un paiement attend votre accord', from: 'Vous payez depuis', pickCountry: 'Choisissez votre pays', change: 'Changer', countryHint: 'Le pays de votre numéro.', searchCountry: 'Cherchez votre pays', noCountry: 'Aucun pays de ce nom', back: 'Retour',
  momo: 'Mobile Money', card: 'Carte bancaire', cards: 'Visa et Mastercard', network: 'Choisissez votre réseau', off: 'Indisponible', none: 'Aucun moyen de payer pour le moment. Réessayez plus tard.',
  noMomo: (c) => `Le mobile money n’est pas disponible : ${c}. Vous pouvez payer par carte ou choisir un autre pays ci-dessus.`, unsure: 'Nous n’avons pas pu confirmer votre pays. Payez par carte, ou choisissez votre pays ci-dessus pour voir le mobile money.', regionCard: 'Le mobile money ne marche pas là où vous êtes. Payez par carte.',
  number: 'Votre numéro mobile money', numberNote: 'Une demande d’approbation arrive sur ce téléphone. Gardez-le près de vous.', cardNote: 'Une page sécurisée s’ouvre dans un nouvel onglet. Revenez ici ensuite, cette fenêtre suit le paiement.',
  pay: (m) => `Payer ${m}`, toCard: (m) => `Aller à la page de carte, ${m}`, goOn: (m) => `Continuer, ${m}`, starting: 'Un instant...',
  blocked: 'Le paiement n’est pas possible ici', blockedLine: 'Les paiements ne marchent pas encore dans votre pays.', seen: (c) => `Nous pensons que vous êtes ici : ${c}.`,
  checking: 'Nous vérifions si vous pouvez payer d’ici...', region: 'Cet événement n’est pas ouvert là où vous êtes', regionLine: 'L’organisateur l’a limité à certains pays. Si c’est une erreur, écrivez à l’organisateur.', otherEvents: 'Voir d’autres événements',
  onPhone: 'Regardez votre téléphone', onPhoneLine: (end) => (end ? `Approuvez le paiement sur le numéro qui finit par ${end}. Cette fenêtre suit toute seule.` : 'Approuvez le paiement sur votre téléphone. Cette fenêtre suit toute seule.'), onCard: 'Terminez sur la page de carte', onCardLine: 'Elle est ouverte dans un autre onglet. Cette fenêtre change dès que le paiement arrive.', reopen: 'Rouvrir la page de carte',
  noPrompt: 'Rien sur votre téléphone ?', noPromptLine: (m) => `Ouvrez le menu mobile money et cherchez un paiement en attente. Votre solde doit couvrir ${m}.`, waiting: 'En attente de la réponse', ref: 'Référence',
  paid: 'Payé', paidLine: (m) => `${m} : bien reçu. Nous vous y emmenons.`, thanks: 'Merci !',
  declined: 'Paiement refusé', declinedLine: 'L’opérateur a refusé. Vous n’avez pas été débité. Vérifiez votre solde ou payez autrement.', again: 'Payer autrement',
  unsureEnd: 'Pas encore confirmé', unsureEndLine: 'Nous n’avons pas eu de réponse à temps. Si vous avez approuvé, l’argent est peut-être parti, donc ne payez pas encore une fois.', first: 'D’abord', firstSteps: ['Cherchez sur votre téléphone un message sur le paiement.', 'Regardez vos e-mails. Nous vous écrivons dès qu’il arrive.', 'Rien après quelques minutes ? Alors vous pouvez recommencer.'], look: 'Fermer, je vérifie mon téléphone et mes e-mails',
  love: 'Ajouter un petit don ?', optional: 'Seulement si vous voulez', loveLine: 'Un don aide des familles pour les soins, l’école et la nourriture des enfants.', stays: (m) => `Votre paiement de ${m} ne change pas.`, ownAmount: 'Autre montant', amountIn: (c) => `Montant en ${c}`, without: 'Pas maintenant', give: (m) => `Donner ${m} et continuer`, withIt: 'Avec votre don',
};
const es: Copy = {
  titles: { donation: 'Completa tu donación', tip: 'Enviar una propina', streaming: 'Enviar un regalo', booking: 'Paga tu reserva', album_purchase: 'Compra tus fotos', other: 'Completa tu pago' },
  close: 'Cerrar', toPay: 'Pagas', gift: 'Regalo', payment: 'Pago', donation: 'Donación', total: 'Total', seeIn: 'Ver el precio en',
  listed: (cur, real, seen) => `El precio está en ${cur}: ${real}. Tu teléfono o tu banco puede mostrar esa cifra, o su propia moneda, en vez de ${seen}.`,
  heldTitle: 'Connekyt guarda este dinero.', held: 'El fotógrafo cobra solo después de la entrega.', sealed: 'Cifrado y protegido por Connekyt',
  how: '¿Cómo quieres pagar?', ask: 'Un pago espera tu aprobación', from: 'Pagas desde', pickCountry: 'Elige tu país', change: 'Cambiar', countryHint: 'El país de tu número.', searchCountry: 'Busca tu país', noCountry: 'No hay ningún país con ese nombre', back: 'Atrás',
  momo: 'Mobile Money', card: 'Tarjeta', cards: 'Visa y Mastercard', network: 'Elige tu red', off: 'No disponible', none: 'Ahora no hay forma de pagar. Inténtalo más tarde.',
  noMomo: (c) => `El dinero móvil no está disponible en ${c}. Puedes pagar con tarjeta o elegir otro país arriba.`, unsure: 'No pudimos confirmar tu país. Paga con tarjeta, o elige tu país arriba para ver el dinero móvil.', regionCard: 'El dinero móvil no funciona donde estás. Paga con tarjeta.',
  number: 'Tu número de dinero móvil', numberNote: 'A este teléfono llega una solicitud para aprobar el pago. Tenlo cerca.', cardNote: 'Se abre una página segura en otra pestaña. Vuelve aquí después, esta ventana sigue el pago.',
  pay: (m) => `Pagar ${m}`, toCard: (m) => `Ir a la página de tarjeta, ${m}`, goOn: (m) => `Continuar, ${m}`, starting: 'Un momento...',
  blocked: 'Aquí no se puede pagar', blockedLine: 'Los pagos aún no funcionan en tu país.', seen: (c) => `Creemos que estás en ${c}.`,
  checking: 'Comprobando si puedes pagar desde aquí...', region: 'Este evento no está abierto donde estás', regionLine: 'El organizador lo limitó a ciertos países. Si crees que es un error, escribe al organizador.', otherEvents: 'Ver otros eventos',
  onPhone: 'Mira tu teléfono', onPhoneLine: (end) => (end ? `Aprueba el pago en el número que termina en ${end}. Esta ventana lo sigue sola.` : 'Aprueba el pago en tu teléfono. Esta ventana lo sigue sola.'), onCard: 'Termina en la página de tarjeta', onCardLine: 'Está abierta en otra pestaña. Esta ventana cambia en cuanto llega el pago.', reopen: 'Abrir otra vez la página de tarjeta',
  noPrompt: '¿Nada en tu teléfono?', noPromptLine: (m) => `Abre el menú de dinero móvil y busca un pago pendiente. Tu saldo debe cubrir ${m}.`, waiting: 'Esperando la respuesta', ref: 'Referencia',
  paid: 'Pagado', paidLine: (m) => `${m} recibido. Te llevamos allí.`, thanks: '¡Gracias!',
  declined: 'Pago rechazado', declinedLine: 'El operador lo rechazó. No se te cobró. Revisa tu saldo o paga de otra forma.', again: 'Pagar de otra forma',
  unsureEnd: 'Aún sin confirmar', unsureEndLine: 'No recibimos respuesta a tiempo. Si lo aprobaste, el dinero puede haber salido de tu cuenta, así que no pagues otra vez todavía.', first: 'Primero', firstSteps: ['Busca en tu teléfono un mensaje sobre el pago.', 'Mira tu correo. Te escribimos en cuanto llega.', '¿Nada después de unos minutos? Entonces puedes empezar de nuevo.'], look: 'Cerrar, revisaré mi teléfono y mi correo',
  love: '¿Añadir un poco de cariño?', optional: 'Solo si quieres', loveLine: 'Una donación ayuda a familias con gastos médicos, escuela y comida para los niños.', stays: (m) => `Tu pago de ${m} no cambia.`, ownAmount: 'Otra cantidad', amountIn: (c) => `Cantidad en ${c}`, without: 'Ahora no', give: (m) => `Dar ${m} y continuar`, withIt: 'Con tu donación',
};
export const PAY = { en, fr, es };
export type PayCopy = Copy;
/** English where no language is around, as in a test. */
export function usePayCopy(): Copy { const l = useContext(LanguageContext)?.locale; return PAY[l as keyof typeof PAY] ?? en; }
