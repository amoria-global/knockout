/** The countries whose Mobile Money the checkout takes, as the payment server listed them on 2026-12-28 (PaymentOperatorRegistry). */
export const CHECKOUT: Record<string, { cur: string; nets: { name: string; icon: string }[] }> = {
  RW: { cur: 'RWF', nets: [{ name: 'MTN Mobile Money', icon: 'mtn' }, { name: 'Airtel Money', icon: 'airtel' }] },
  UG: { cur: 'UGX', nets: [{ name: 'MTN Mobile Money', icon: 'mtn' }, { name: 'Airtel Money', icon: 'airtel' }] },
  KE: { cur: 'KES', nets: [{ name: 'M-Pesa', icon: 'mpesa' }] },
  TZ: { cur: 'TZS', nets: [{ name: 'Airtel Money', icon: 'airtel' }, { name: 'M-Pesa (Vodacom)', icon: 'mpesa' }, { name: 'Mixx by Yas (Tigo)', icon: 'tigo' }, { name: 'Halotel Pesa', icon: 'halotel' }] },
  CD: { cur: 'CDF', nets: [{ name: 'M-Pesa', icon: 'mpesa' }, { name: 'Airtel Money', icon: 'airtel' }, { name: 'Orange Money', icon: 'orange' }] },
  ZM: { cur: 'ZMW', nets: [{ name: 'MTN Mobile Money', icon: 'mtn' }, { name: 'Airtel Money', icon: 'airtel' }, { name: 'Zamtel Kwacha', icon: 'zamtel' }] },
  CG: { cur: 'XAF', nets: [{ name: 'MTN Mobile Money', icon: 'mtn' }, { name: 'Airtel Money', icon: 'airtel' }] },
  CM: { cur: 'XAF', nets: [{ name: 'MTN Mobile Money', icon: 'mtn' }] },
  GA: { cur: 'XAF', nets: [{ name: 'Airtel Money', icon: 'airtel' }] },
  CI: { cur: 'XOF', nets: [{ name: 'MTN Mobile Money', icon: 'mtn' }, { name: 'Orange Money', icon: 'orange' }] },
  BJ: { cur: 'XOF', nets: [{ name: 'MTN Mobile Money', icon: 'mtn' }] },
  SN: { cur: 'XOF', nets: [{ name: 'Orange Money', icon: 'orange' }, { name: 'Mixx by Yas (Free Money)', icon: 'free' }] },
  SL: { cur: 'SLE', nets: [{ name: 'Orange Money', icon: 'orange' }] },
};

const en = {
  back: 'Help Center', title: 'Pay the way you *already* pay.', line: 'Mobile Money in 13 African countries, Visa and Mastercard everywhere. You see the currency and the total before you confirm.',
  cardsLabel: 'Ways to pay in Rwanda', photo: 'A woman at an outdoor event, smiling, with her phone in her hand',
  momo: 'Mobile Money where you _live_.', momoLine: 'Choose your country to see the networks our checkout takes there.', pick: 'Country',
  paysIn: (cur: string) => `pays in ${cur}`, andCard: 'Visa or Mastercard', elsewhere: 'Somewhere else? Pay with Visa or Mastercard. We do not take American Express, Discover, PayPal, bank transfers or cash.',
  how: 'Two ways, a few _taps_.',
  byMomo: { name: 'With Mobile Money', steps: ['At checkout, choose your network and enter your Mobile Money number.', 'A request appears on that phone. Check the amount and approve it with your PIN.', 'Stay on the page. It tells you when the payment has arrived.'] },
  byCard: { name: 'With Visa or Mastercard', steps: ['At checkout, choose the card. A payment page opens in a new tab.', 'Enter your card there. Your bank may ask you to confirm it.', 'Come back to the first tab. It tells you when the payment has arrived.'] },
  stuck: 'If something _stops_.',
  help: [
    { q: 'No request came to my phone', a: 'Check that the number is your Mobile Money number, that the phone is on and has signal, and that the country is right. Wait a few minutes before you try again.' },
    { q: 'I approved it, but the page still waits', a: 'Do not pay a second time yet. Look for the message from your network and for our email. If money left your account and nothing arrived, call us with the time and the number you paid from.' },
    { q: 'I bought photos and lost my code', a: 'Open the album or Explore again and choose the email way. We send your codes to the address you paid with.' },
    { q: 'My card was refused', a: 'Ask your bank whether online and international payments are switched on, and check that there is enough on the card. You can also pay with Mobile Money if your country has it.' },
    { q: 'Do you keep my card number?', a: 'You enter it on the payment company’s page, not on ours. Never send your PIN or card number to anybody, also not to us.' },
  ],
  call: 'Call us:', held: 'When the photographer gets paid', privacy: 'Read our privacy policy',
};
type Copy = typeof en;
const fr: Copy = {
  back: 'Centre d’aide', title: 'Payez comme vous en avez *l’habitude*.', line: 'Mobile Money dans 13 pays d’Afrique, Visa et Mastercard partout. Vous voyez la devise et le total avant de confirmer.',
  cardsLabel: 'Moyens de paiement au Rwanda', photo: 'Une femme souriante à un événement en plein air, son téléphone à la main',
  momo: 'Le Mobile Money de _chez vous_.', momoLine: 'Choisissez votre pays pour voir les réseaux acceptés au paiement.', pick: 'Pays',
  paysIn: (cur) => `paie en ${cur}`, andCard: 'Visa ou Mastercard', elsewhere: 'Vous êtes ailleurs ? Payez par Visa ou Mastercard. Nous n’acceptons pas American Express, Discover, PayPal, les virements ni les espèces.',
  how: 'Deux façons, quelques _gestes_.',
  byMomo: { name: 'Avec Mobile Money', steps: ['Au paiement, choisissez votre réseau et saisissez votre numéro Mobile Money.', 'Une demande apparaît sur ce téléphone. Vérifiez le montant et validez avec votre code PIN.', 'Restez sur la page. Elle vous dit quand le paiement est arrivé.'] },
  byCard: { name: 'Avec Visa ou Mastercard', steps: ['Au paiement, choisissez la carte. Une page de paiement s’ouvre dans un nouvel onglet.', 'Saisissez-y votre carte. Votre banque peut vous demander de confirmer.', 'Revenez au premier onglet. Il vous dit quand le paiement est arrivé.'] },
  stuck: 'Si quelque chose _bloque_.',
  help: [
    { q: 'Aucune demande n’est arrivée sur mon téléphone', a: 'Vérifiez que le numéro est bien votre numéro Mobile Money, que le téléphone est allumé et capte, et que le pays est le bon. Attendez quelques minutes avant de réessayer.' },
    { q: 'J’ai validé, mais la page attend toujours', a: 'Ne payez pas une deuxième fois tout de suite. Cherchez le message de votre réseau et notre email. Si l’argent est parti et que rien n’est arrivé, appelez-nous avec l’heure et le numéro utilisé.' },
    { q: 'J’ai acheté des photos et perdu mon code', a: 'Rouvrez l’album ou Explorer et choisissez l’option par email. Nous envoyons vos codes à l’adresse utilisée pour payer.' },
    { q: 'Ma carte a été refusée', a: 'Demandez à votre banque si les paiements en ligne et à l’étranger sont activés, et vérifiez le solde. Vous pouvez aussi payer par Mobile Money si votre pays le propose.' },
    { q: 'Gardez-vous mon numéro de carte ?', a: 'Vous le saisissez sur la page de la société de paiement, pas sur la nôtre. N’envoyez jamais votre code PIN ni votre numéro de carte à personne, même pas à nous.' },
  ],
  call: 'Appelez-nous :', held: 'Quand le photographe est payé', privacy: 'Lire notre politique de confidentialité',
};
const es: Copy = {
  back: 'Centro de ayuda', title: 'Paga como *siempre* pagas.', line: 'Dinero móvil en 13 países de África, Visa y Mastercard en todas partes. Ves la moneda y el total antes de confirmar.',
  cardsLabel: 'Formas de pago en Ruanda', photo: 'Una mujer sonríe en un evento al aire libre con el teléfono en la mano',
  momo: 'El dinero móvil de _tu país_.', momoLine: 'Elige tu país para ver las redes que aceptamos al pagar.', pick: 'País',
  paysIn: (cur) => `paga en ${cur}`, andCard: 'Visa o Mastercard', elsewhere: '¿Estás en otro lugar? Paga con Visa o Mastercard. No aceptamos American Express, Discover, PayPal, transferencias ni efectivo.',
  how: 'Dos formas, pocos _toques_.',
  byMomo: { name: 'Con dinero móvil', steps: ['Al pagar, elige tu red y escribe tu número de dinero móvil.', 'Llega una solicitud a ese teléfono. Revisa el importe y apruébalo con tu PIN.', 'Quédate en la página. Te avisa cuando el pago ha llegado.'] },
  byCard: { name: 'Con Visa o Mastercard', steps: ['Al pagar, elige la tarjeta. Se abre una página de pago en otra pestaña.', 'Escribe allí tu tarjeta. Tu banco puede pedirte que lo confirmes.', 'Vuelve a la primera pestaña. Te avisa cuando el pago ha llegado.'] },
  stuck: 'Si algo se _detiene_.',
  help: [
    { q: 'No llegó ninguna solicitud a mi teléfono', a: 'Comprueba que el número es el de tu dinero móvil, que el teléfono está encendido y con señal, y que el país es el correcto. Espera unos minutos antes de intentarlo otra vez.' },
    { q: 'Lo aprobé, pero la página sigue esperando', a: 'No pagues otra vez todavía. Busca el mensaje de tu red y nuestro correo. Si salió dinero de tu cuenta y no llegó nada, llámanos con la hora y el número con el que pagaste.' },
    { q: 'Compré fotos y perdí mi código', a: 'Abre otra vez el álbum o Explorar y elige la opción del correo. Enviamos tus códigos a la dirección con la que pagaste.' },
    { q: 'Rechazaron mi tarjeta', a: 'Pregunta a tu banco si los pagos en línea e internacionales están activados y revisa el saldo. También puedes pagar con dinero móvil si tu país lo tiene.' },
    { q: '¿Guardan mi número de tarjeta?', a: 'Lo escribes en la página de la empresa de pagos, no en la nuestra. Nunca envíes tu PIN ni tu número de tarjeta a nadie, tampoco a nosotros.' },
  ],
  call: 'Llámanos:', held: 'Cuándo cobra el fotógrafo', privacy: 'Leer nuestra política de privacidad',
};
export const PAY_COPY = { en, fr, es };
