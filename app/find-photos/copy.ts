'use client';
import { useLanguage } from '../providers/LanguageProvider';

/** Every word of Find My Photos in the three languages of the site. The type of English is the rule for the others. */
const s = (n: number) => (n === 1 ? '' : 's');

const en = {
  gate: {
    title: 'Find my *photos*.',
    line: 'Look into the mirror. One selfie finds the event photos you are in, free and without an account.',
    selfie: 'Take a selfie', upload: 'Upload a photo',
    private: 'Your selfie is compared, then deleted. It is never stored.', policy: 'Privacy policy',
    or: 'Have an album code?', codeHint: 'It came with the email or the QR card from your photographer.', code: 'Album code', open: 'Open album', opening: 'Opening',
    onlyIn: (t: string) => `Searching only in ${t}`, onlyThis: 'Searching only in this event', all: 'Search all events',
    drop: 'Let go to use this photo',
    steps: 'How it _works_.',
    notes: [
      { name: 'Your face is the key', text: 'We compare your selfie with the photos of published events and show the ones that appear to include you. Private events and private albums are never searched.' },
      { name: 'Free photos and paid ones', text: 'Some photographers give photos away, others sell them one by one. You see the price on each photo before you choose anything.' },
      { name: 'Paid before?', text: 'You never pay twice. Open the album with its code, choose “Already paid”, and use your unlock code or the email you paid with.' },
    ],
    explore: 'Just looking? Browse photos on Explore',
  },
  mirror: {
    label: 'Mirror for your selfie', center: 'Put your face inside the frame', capture: 'Take the photo', cancel: 'Cancel',
    ready: 'Good. Is your face clear?', find: 'Find my photos', again: 'Choose another',
    looking: 'Looking for you', lookingLine: 'Comparing your face with the event photos',
    noFace: 'We could not see a face. Try again with your face straight and in good light.',
    refused: 'The camera did not open. Allow it in your browser, or upload a photo instead.',
    title: 'Find *yourself* here.', line: 'One selfie picks out the photos you are in. It is compared, then deleted.', close: 'Close',
  },
  claim: {
    free: 'Free album', title: 'This album is *yours*.', by: (n: string) => `by ${n}`, line: 'Enter your email and we will send you a code to open it.',
    email: 'Your email', send: 'Send my code', sending: 'Sending', back: 'Back',
    inbox: 'Check your _inbox_.', sent: 'We sent a 6-digit code to', open: 'Open my album', checking: 'Checking', none: 'Nothing arrived?', resend: 'Send it again', resendIn: (t: string) => `Send again in ${t}`, change: 'Use another email',
  },
  album: {
    free: 'Free album', paid: 'Event album', mine: 'Photos with *you*', events: (n: number) => `from ${n} events`, untitled: 'Event album', count: (n: number) => `${n} photo${s(n)}`,
    each: (p: string) => `${p} each`, matched: 'You are in these', selfie: 'Find me with a selfie', paidBefore: 'Already paid?', showAll: 'Show all photos', other: 'Another event', selectAll: 'Select all',
    ends: (d: number) => (d <= 0 ? 'This album has expired' : `Closes in ${d} day${s(d)}`),
    quota: 'Free photos', used: (n: number, of: number | string) => `${n} of ${of} chosen`, extra: (p: string) => `Every extra photo is ${p}`, extras: (n: number) => `${n} extra in your choice`, owned: (n: number) => `${n} already yours`,
    none: 'No photo matched.', noneLine: 'Try another selfie with your face straight and in good light, or ask your photographer for the album code.', tryAgain: 'Try another selfie',
    view: 'Look closer', select: 'Select this photo', unselect: 'Take out of the selection', yours: 'Yours', freeTag: 'Free', download: 'Download', buy: (p: string) => `Buy for ${p}`,
    deck: 'The photos, one by one', play: 'Play the photos', pause: 'Pause the photos', wall: 'All together', hint: 'Tap a photo to look closer. Tap its circle to select it.',
  },
  tray: {
    label: 'Your selection', chosen: (n: number) => `${n} photo${s(n)} selected`, clear: 'Clear', get: (n: number) => `Download ${n}`, buy: (n: number, p: string) => `Buy ${n} for ${p}`,
    toGet: (n: number) => `${n} to download`, toBuy: (n: number, p: string) => `${n} to buy, ${p}`, free: 'Free of charge', within: 'Free, within your album’s limit', extras: (n: number, p: string) => `${n} extra, ${p}`, buyExtras: (n: number, p: string) => `Pay ${p} for ${n} extra`,
  },
  viewer: {
    label: 'Photo viewer', prev: 'Previous photo', next: 'Next photo', close: 'Close', preview: 'Preview. Buy it for the clean original.', photographer: 'Photographer', of: (a: number, b: number) => `${a} of ${b}`,
    freeTitle: 'Free photo', freeLine: 'Select the photos you want, then download them together.', add: 'Select', added: 'Selected', ownedTitle: 'This one is yours', ownedLine: 'Download the original whenever you like.', original: 'Download the original',
    paidLine: 'The original without marks, downloaded as soon as you have paid, with a receipt in your inbox.', buy: 'Buy this photo', download: 'Download',
  },
  extras: { title: 'A few of these cost *extra*.', line: (cap: number, over: number, p: string) => `The first ${cap} new photo${s(cap)} ${cap === 1 ? 'is' : 'are'} free. You chose ${over} more, at ${p} each.`, used: 'Free photos used', owned: 'Already yours, free', paid: 'Extra photos', total: 'To pay', change: 'Change my choice', go: 'Continue to payment' },
  details: { title: 'Who are these _for_?', line: 'For your receipt, and so that you never pay twice for the same photo.', name: 'Full name', namePh: 'Aline Uwase', email: 'Email', emailPh: 'you@example.com', cancel: 'Cancel', go: 'Continue', busy: 'Checking' },
  unlock: { title: 'Get your photos _back_.', line: 'Use the unlock code from your receipt, or the email you paid with.', code: 'I have a code', email: 'Use my email', codeLabel: 'Unlock code', codeNote: 'Opens the photos of that purchase.', emailNote: 'We send the unlock codes of every purchase in this album to that email.', cancel: 'Cancel', go: 'Unlock and download', send: 'Send my codes', busy: 'Checking' },
  saved: { title: 'Keep your unlock code', line: 'It is in your email too. It opens these photos again, any time.', copy: 'Copy', copied: 'Copied', close: 'Close' },
  pay: (n: number) => `Buy ${n} photo${s(n)}`,
  archive: { title: 'This album is archived', line: (p: string) => `Albums close after 6 months. Pay ${p} to open it again for another 6 months.`, go: (p: string) => `Open it for ${p}`, pay: 'Open album' },
  /** What happens while the page works. usePhotos.ts says these. */
  notices: {
    enterCode: 'Please enter your album code.', badCode: 'We do not know this code. Check it and try again.', loadFailed: 'The album did not load. Please try again.', badLink: 'This album link is not valid.', openFailed: 'We could not open this album. Check your connection and try again.',
    noMatch: 'No matching photos found. Try a clearer photo.', unreadable: 'We cannot open this picture. Please choose a JPG or PNG photo.', scanFailed: 'The search did not finish. Check your connection and try again.',
    notInvited: 'This email was not invited to this album.', requestFailed: 'We could not send the code. Please try again.', offline: 'There is no connection. Please try again.', wrongCode: 'That code is not right. Please try again.', oldCode: 'That code is too old. Ask for a new one.',
    pickOne: 'Select at least one photo first.', atMost: (n: number) => `This album gives you ${n} new photo${s(n)} for free, and no more.`, preparing: 'Preparing your payment', notIdentified: 'We could not prepare your payment. Please try again.', payNotStarted: 'The payment could not start.', payCancelled: 'Payment cancelled. Your selection is unchanged.',
    freeDownloading: (n: number) => `Downloading ${n} photo${s(n)}. Your link stays open, so come back any time.`, extrasConfirm: (n: number) => `${n} of these ${n === 1 ? 'is an extra photo' : 'are extra photos'}. Please confirm to go on.`, payExtras: (p: string, n: number) => `Pay ${p} for ${n} extra photo${s(n)} to download everything.`, extrasDone: (n: number) => `Payment received. ${n} extra photo${s(n)} unlocked and downloading.`,
    alreadyYours: 'These photos are already yours.', noAlbum: 'We lost track of the album. Please search again.', downloadRefused: 'This download was refused. Open the page again, or use your unlock code.', downloadFailed: 'The download did not work. Please try again.',
    recording: 'Payment received. Recording your purchase', waiting: 'Waiting for the payment service to confirm. This can take up to a minute.', notFinal: (why: string) => `We could not finish your purchase yet${why ? `: ${why}` : ''}. If you were charged, your payment is safe. Do not pay again: check your email for an unlock code, or contact support.`,
    downloadingAll: 'Downloading your photos', doneWithCode: (c: string) => `Done. Keep your unlock code: ${c}`, done: 'Done.', yoursDownloading: 'These are already yours. Downloading', someYours: (a: number, b: number) => `${a} already yours. Going on with the other ${b}.`,
    nameMissing: 'Please enter your name.', emailWrong: 'Please enter a valid email.', detailsFailed: 'We could not check your details. Please try again.', boughtBefore: 'This email has bought photos here before. We sent its unlock codes to your inbox; use one to download those again.',
    albumFirst: 'Open an album first, with its code or a selfie.', enterUnlock: 'Enter your unlock code.', unlockFailed: 'That code did not open anything. Check it and try again.', unlocked: (n: number) => `${n} photo${s(n)} unlocked. Downloading`, noPurchases: 'We found no purchase with this email.', codesSent: 'If this email bought photos here, we sent the unlock codes to it. Enter a code to download.', unlockEmailFailed: 'We could not look up that email. Please try again.',
    needsAlbumCode: 'This photo cannot be bought here. Open its album with the album code to buy it.',
  },
};
export type FindCopy = typeof en;
export type Notices = FindCopy['notices'];

const fr: FindCopy = {
  gate: {
    title: 'Trouver mes *photos*.',
    line: 'Regardez-vous dans le miroir. Un selfie retrouve les photos où vous êtes, gratuitement et sans compte.',
    selfie: 'Prendre un selfie', upload: 'Choisir une photo',
    private: 'Votre selfie est comparé, puis supprimé. Il n’est jamais conservé.', policy: 'Confidentialité',
    or: 'Vous avez un code d’album ?', codeHint: 'Il est dans l’email ou sur la carte QR de votre photographe.', code: 'Code de l’album', open: 'Ouvrir l’album', opening: 'Ouverture',
    onlyIn: (t) => `Recherche seulement dans ${t}`, onlyThis: 'Recherche seulement dans cet événement', all: 'Chercher partout',
    drop: 'Lâchez pour utiliser cette photo',
    steps: 'Comment ça _marche_.',
    notes: [
      { name: 'Votre visage est la clé', text: 'Nous comparons votre selfie aux photos des événements publiés et montrons celles où vous semblez apparaître. Les événements et albums privés ne sont jamais inclus.' },
      { name: 'Des photos gratuites, d’autres payantes', text: 'Certains photographes offrent leurs photos, d’autres les vendent une par une. Le prix est sur chaque photo avant tout choix.' },
      { name: 'Déjà payé ?', text: 'Vous ne payez jamais deux fois. Ouvrez l’album avec son code, choisissez « Déjà payé ? » et utilisez votre code de déblocage ou l’email du paiement.' },
    ],
    explore: 'Envie de regarder ? Parcourez Explore',
  },
  mirror: {
    label: 'Miroir pour votre selfie', center: 'Placez votre visage dans le cadre', capture: 'Prendre la photo', cancel: 'Annuler',
    ready: 'Bien. Votre visage est-il net ?', find: 'Trouver mes photos', again: 'En choisir une autre',
    looking: 'Nous vous cherchons', lookingLine: 'Comparaison de votre visage avec les photos',
    noFace: 'Aucun visage visible. Réessayez de face, avec une bonne lumière.',
    refused: 'La caméra ne s’est pas ouverte. Autorisez-la dans votre navigateur ou choisissez une photo.',
    title: 'Retrouvez-*vous* ici.', line: 'Un selfie fait ressortir les photos où vous êtes. Il est comparé, puis supprimé.', close: 'Fermer',
  },
  claim: {
    free: 'Album gratuit', title: 'Cet album est à *vous*.', by: (n) => `par ${n}`, line: 'Indiquez votre email et nous vous enverrons un code pour l’ouvrir.',
    email: 'Votre email', send: 'Envoyer mon code', sending: 'Envoi', back: 'Retour',
    inbox: 'Regardez vos _emails_.', sent: 'Nous avons envoyé un code à 6 chiffres à', open: 'Ouvrir mon album', checking: 'Vérification', none: 'Rien reçu ?', resend: 'Renvoyer', resendIn: (t) => `Renvoyer dans ${t}`, change: 'Utiliser un autre email',
  },
  album: {
    free: 'Album gratuit', paid: 'Album d’événement', mine: 'Les photos avec *vous*', events: (n) => `de ${n} événements`, untitled: 'Album d’événement', count: (n) => `${n} photo${s(n)}`,
    each: (p) => `${p} chacune`, matched: 'Vous êtes sur celles-ci', selfie: 'Me trouver avec un selfie', paidBefore: 'Déjà payé ?', showAll: 'Voir toutes les photos', other: 'Autre événement', selectAll: 'Tout choisir',
    ends: (d) => (d <= 0 ? 'Cet album a expiré' : `Se ferme dans ${d} jour${s(d)}`),
    quota: 'Photos gratuites', used: (n, of) => `${n} sur ${of} choisies`, extra: (p) => `Chaque photo en plus coûte ${p}`, extras: (n) => `${n} en plus dans votre choix`, owned: (n) => `${n} déjà à vous`,
    none: 'Aucune photo trouvée.', noneLine: 'Essayez un autre selfie, de face et bien éclairé, ou demandez le code de l’album à votre photographe.', tryAgain: 'Essayer un autre selfie',
    view: 'Voir de plus près', select: 'Choisir cette photo', unselect: 'Retirer du choix', yours: 'À vous', freeTag: 'Gratuit', download: 'Télécharger', buy: (p) => `Acheter pour ${p}`,
    deck: 'Les photos, une par une', play: 'Lancer les photos', pause: 'Mettre en pause', wall: 'Toutes ensemble', hint: 'Touchez une photo pour l’agrandir. Touchez son cercle pour la choisir.',
  },
  tray: {
    label: 'Votre choix', chosen: (n) => `${n} photo${s(n)} choisie${s(n)}`, clear: 'Effacer', get: (n) => `Télécharger ${n}`, buy: (n, p) => `Acheter ${n} pour ${p}`,
    toGet: (n) => `${n} à télécharger`, toBuy: (n, p) => `${n} à acheter, ${p}`, free: 'Sans frais', within: 'Gratuit, dans la limite de votre album', extras: (n, p) => `${n} en plus, ${p}`, buyExtras: (n, p) => `Payer ${p} pour ${n} en plus`,
  },
  viewer: {
    label: 'Visionneuse de photos', prev: 'Photo précédente', next: 'Photo suivante', close: 'Fermer', preview: 'Aperçu. Achetez-la pour l’original sans marque.', photographer: 'Photographe', of: (a, b) => `${a} sur ${b}`,
    freeTitle: 'Photo gratuite', freeLine: 'Choisissez vos photos, puis téléchargez-les ensemble.', add: 'Choisir', added: 'Choisie', ownedTitle: 'Celle-ci est à vous', ownedLine: 'Téléchargez l’original quand vous voulez.', original: 'Télécharger l’original',
    paidLine: 'L’original sans marque, téléchargé dès que vous avez payé, avec un reçu par email.', buy: 'Acheter cette photo', download: 'Télécharger',
  },
  extras: { title: 'Certaines sont en *supplément*.', line: (cap, over, p) => `${cap === 1 ? 'La première nouvelle photo est gratuite' : `Les ${cap} premières nouvelles photos sont gratuites`}. Vous en avez choisi ${over} de plus, à ${p} chacune.`, used: 'Photos gratuites utilisées', owned: 'Déjà à vous, gratuites', paid: 'Photos en plus', total: 'À payer', change: 'Changer mon choix', go: 'Continuer vers le paiement' },
  details: { title: 'C’est pour _qui_ ?', line: 'Pour votre reçu, et pour ne jamais payer deux fois la même photo.', name: 'Nom complet', namePh: 'Aline Uwase', email: 'Email', emailPh: 'vous@exemple.com', cancel: 'Annuler', go: 'Continuer', busy: 'Vérification' },
  unlock: { title: 'Récupérez vos _photos_.', line: 'Utilisez le code de déblocage de votre reçu, ou l’email du paiement.', code: 'J’ai un code', email: 'Avec mon email', codeLabel: 'Code de déblocage', codeNote: 'Ouvre les photos de cet achat.', emailNote: 'Nous envoyons à cet email les codes de tous les achats faits dans cet album.', cancel: 'Annuler', go: 'Débloquer et télécharger', send: 'Envoyer mes codes', busy: 'Vérification' },
  saved: { title: 'Gardez votre code de déblocage', line: 'Il est aussi dans vos emails. Il rouvre ces photos à tout moment.', copy: 'Copier', copied: 'Copié', close: 'Fermer' },
  pay: (n) => `Acheter ${n} photo${s(n)}`,
  archive: { title: 'Cet album est archivé', line: (p) => `Les albums se ferment après 6 mois. Payez ${p} pour le rouvrir 6 mois de plus.`, go: (p) => `Le rouvrir pour ${p}`, pay: 'Rouvrir l’album' },
  notices: {
    enterCode: 'Entrez le code de votre album.', badCode: 'Nous ne connaissons pas ce code. Vérifiez-le et réessayez.', loadFailed: 'L’album ne s’est pas chargé. Réessayez.', badLink: 'Ce lien d’album n’est pas valide.', openFailed: 'Impossible d’ouvrir cet album. Vérifiez votre connexion et réessayez.',
    noMatch: 'Aucune photo trouvée. Essayez avec une photo plus nette.', unreadable: 'Impossible d’ouvrir cette image. Choisissez une photo JPG ou PNG.', scanFailed: 'La recherche ne s’est pas terminée. Vérifiez votre connexion et réessayez.',
    notInvited: 'Cet email n’est pas invité à cet album.', requestFailed: 'Le code n’a pas pu être envoyé. Réessayez.', offline: 'Pas de connexion. Réessayez.', wrongCode: 'Ce code n’est pas bon. Réessayez.', oldCode: 'Ce code est trop ancien. Demandez-en un nouveau.',
    pickOne: 'Choisissez d’abord au moins une photo.', atMost: (n) => `Cet album vous offre ${n} nouvelle${s(n)} photo${s(n)}, pas plus.`, preparing: 'Préparation de votre paiement', notIdentified: 'Le paiement n’a pas pu être préparé. Réessayez.', payNotStarted: 'Le paiement n’a pas pu commencer.', payCancelled: 'Paiement annulé. Votre choix n’a pas changé.',
    freeDownloading: (n) => `Téléchargement de ${n} photo${s(n)}. Votre lien reste ouvert, revenez quand vous voulez.`, extrasConfirm: (n) => `${n} photo${s(n)} de votre choix ${n === 1 ? 'est' : 'sont'} en plus. Confirmez pour continuer.`, payExtras: (p, n) => `Payez ${p} pour ${n} photo${s(n)} en plus et tout télécharger.`, extrasDone: (n) => `Paiement reçu. ${n} photo${s(n)} en plus débloquée${s(n)}, téléchargement en cours.`,
    alreadyYours: 'Ces photos sont déjà à vous.', noAlbum: 'Nous avons perdu l’album. Relancez la recherche.', downloadRefused: 'Ce téléchargement a été refusé. Rouvrez la page ou utilisez votre code de déblocage.', downloadFailed: 'Le téléchargement n’a pas marché. Réessayez.',
    recording: 'Paiement reçu. Enregistrement de votre achat', waiting: 'Nous attendons la confirmation du service de paiement. Cela peut prendre une minute.', notFinal: (why) => `Nous n’avons pas encore pu terminer votre achat${why ? ` : ${why}` : ''}. Si vous avez été débité, votre paiement est en sécurité. Ne payez pas de nouveau : cherchez un code de déblocage dans vos emails ou contactez l’assistance.`,
    downloadingAll: 'Téléchargement de vos photos', doneWithCode: (c) => `C’est fait. Gardez votre code de déblocage : ${c}`, done: 'C’est fait.', yoursDownloading: 'Elles sont déjà à vous. Téléchargement', someYours: (a, b) => `${a} déjà à vous. On continue avec les ${b} autres.`,
    nameMissing: 'Entrez votre nom.', emailWrong: 'Entrez un email valide.', detailsFailed: 'Impossible de vérifier vos informations. Réessayez.', boughtBefore: 'Cet email a déjà acheté des photos ici. Nous avons envoyé ses codes de déblocage dans vos emails ; utilisez-en un pour les télécharger de nouveau.',
    albumFirst: 'Ouvrez d’abord un album, avec son code ou un selfie.', enterUnlock: 'Entrez votre code de déblocage.', unlockFailed: 'Ce code n’ouvre rien. Vérifiez-le et réessayez.', unlocked: (n) => `${n} photo${s(n)} débloquée${s(n)}. Téléchargement`, noPurchases: 'Aucun achat trouvé avec cet email.', codesSent: 'Si cet email a acheté des photos ici, nous lui avons envoyé les codes de déblocage. Entrez un code pour télécharger.', unlockEmailFailed: 'Impossible de vérifier cet email. Réessayez.',
    needsAlbumCode: 'Cette photo ne peut pas être achetée ici. Ouvrez son album avec le code de l’album pour l’acheter.',
  },
};

const es: FindCopy = {
  gate: {
    title: 'Encontrar mis *fotos*.',
    line: 'Mírate en el espejo. Un selfie encuentra las fotos en las que sales, gratis y sin cuenta.',
    selfie: 'Hacerme un selfie', upload: 'Subir una foto',
    private: 'Tu selfie se compara y luego se borra. Nunca se guarda.', policy: 'Privacidad',
    or: '¿Tienes un código de álbum?', codeHint: 'Viene en el correo o en la tarjeta QR de tu fotógrafo.', code: 'Código del álbum', open: 'Abrir álbum', opening: 'Abriendo',
    onlyIn: (t) => `Buscando solo en ${t}`, onlyThis: 'Buscando solo en este evento', all: 'Buscar en todos',
    drop: 'Suelta para usar esta foto',
    steps: 'Cómo _funciona_.',
    notes: [
      { name: 'Tu cara es la llave', text: 'Comparamos tu selfie con las fotos de eventos publicados y mostramos aquellas en las que parece que sales. Los eventos y álbumes privados nunca se buscan.' },
      { name: 'Fotos gratis y fotos de pago', text: 'Algunos fotógrafos regalan sus fotos y otros las venden una a una. Ves el precio en cada foto antes de elegir.' },
      { name: '¿Ya pagaste?', text: 'Nunca pagas dos veces. Abre el álbum con su código, elige «¿Ya pagaste?» y usa tu código de desbloqueo o el correo con el que pagaste.' },
    ],
    explore: '¿Solo mirando? Descubre fotos en Explore',
  },
  mirror: {
    label: 'Espejo para tu selfie', center: 'Pon tu cara dentro del marco', capture: 'Hacer la foto', cancel: 'Cancelar',
    ready: 'Bien. ¿Se ve clara tu cara?', find: 'Encontrar mis fotos', again: 'Elegir otra',
    looking: 'Te estamos buscando', lookingLine: 'Comparando tu cara con las fotos del evento',
    noFace: 'No vimos ninguna cara. Prueba de frente y con buena luz.',
    refused: 'La cámara no se abrió. Permítela en tu navegador o sube una foto.',
    title: 'Encuéntra*te* aquí.', line: 'Un selfie destaca las fotos en las que sales. Se compara y luego se borra.', close: 'Cerrar',
  },
  claim: {
    free: 'Álbum gratis', title: 'Este álbum es *tuyo*.', by: (n) => `de ${n}`, line: 'Escribe tu correo y te enviaremos un código para abrirlo.',
    email: 'Tu correo', send: 'Enviar mi código', sending: 'Enviando', back: 'Volver',
    inbox: 'Mira tu _correo_.', sent: 'Enviamos un código de 6 cifras a', open: 'Abrir mi álbum', checking: 'Comprobando', none: '¿No llegó nada?', resend: 'Enviar de nuevo', resendIn: (t) => `Enviar de nuevo en ${t}`, change: 'Usar otro correo',
  },
  album: {
    free: 'Álbum gratis', paid: 'Álbum del evento', mine: 'Las fotos *contigo*', events: (n) => `de ${n} eventos`, untitled: 'Álbum del evento', count: (n) => `${n} foto${s(n)}`,
    each: (p) => `${p} cada una`, matched: 'Sales en estas', selfie: 'Encontrarme con un selfie', paidBefore: '¿Ya pagaste?', showAll: 'Ver todas las fotos', other: 'Otro evento', selectAll: 'Elegir todas',
    ends: (d) => (d <= 0 ? 'Este álbum ha caducado' : `Se cierra en ${d} día${s(d)}`),
    quota: 'Fotos gratis', used: (n, of) => `${n} de ${of} elegidas`, extra: (p) => `Cada foto extra cuesta ${p}`, extras: (n) => `${n} extra en tu selección`, owned: (n) => `${n} ya son tuyas`,
    none: 'Ninguna foto coincide.', noneLine: 'Prueba otro selfie, de frente y con buena luz, o pide el código del álbum a tu fotógrafo.', tryAgain: 'Probar otro selfie',
    view: 'Ver de cerca', select: 'Elegir esta foto', unselect: 'Quitar de la selección', yours: 'Tuya', freeTag: 'Gratis', download: 'Descargar', buy: (p) => `Comprar por ${p}`,
    deck: 'Las fotos, una por una', play: 'Reproducir las fotos', pause: 'Pausar las fotos', wall: 'Todas juntas', hint: 'Toca una foto para verla de cerca. Toca su círculo para elegirla.',
  },
  tray: {
    label: 'Tu selección', chosen: (n) => `${n} foto${s(n)} elegida${s(n)}`, clear: 'Borrar', get: (n) => `Descargar ${n}`, buy: (n, p) => `Comprar ${n} por ${p}`,
    toGet: (n) => `${n} para descargar`, toBuy: (n, p) => `${n} para comprar, ${p}`, free: 'Sin coste', within: 'Gratis, dentro del límite de tu álbum', extras: (n, p) => `${n} extra, ${p}`, buyExtras: (n, p) => `Pagar ${p} por ${n} extra`,
  },
  viewer: {
    label: 'Visor de fotos', prev: 'Foto anterior', next: 'Foto siguiente', close: 'Cerrar', preview: 'Vista previa. Cómprala para tener el original sin marcas.', photographer: 'Fotógrafo', of: (a, b) => `${a} de ${b}`,
    freeTitle: 'Foto gratis', freeLine: 'Elige las fotos que quieras y descárgalas juntas.', add: 'Elegir', added: 'Elegida', ownedTitle: 'Esta es tuya', ownedLine: 'Descarga el original cuando quieras.', original: 'Descargar el original',
    paidLine: 'El original sin marcas, descargado en cuanto pagas, con un recibo en tu correo.', buy: 'Comprar esta foto', download: 'Descargar',
  },
  extras: { title: 'Algunas cuestan un *extra*.', line: (cap, over, p) => `${cap === 1 ? 'La primera foto nueva es gratis' : `Las primeras ${cap} fotos nuevas son gratis`}. Elegiste ${over} más, a ${p} cada una.`, used: 'Fotos gratis usadas', owned: 'Ya son tuyas, gratis', paid: 'Fotos extra', total: 'A pagar', change: 'Cambiar mi selección', go: 'Continuar al pago' },
  details: { title: '¿Para _quién_ son?', line: 'Para tu recibo, y para que nunca pagues dos veces la misma foto.', name: 'Nombre completo', namePh: 'Aline Uwase', email: 'Correo', emailPh: 'tu@ejemplo.com', cancel: 'Cancelar', go: 'Continuar', busy: 'Comprobando' },
  unlock: { title: 'Recupera tus _fotos_.', line: 'Usa el código de desbloqueo de tu recibo o el correo con el que pagaste.', code: 'Tengo un código', email: 'Usar mi correo', codeLabel: 'Código de desbloqueo', codeNote: 'Abre las fotos de esa compra.', emailNote: 'Enviamos a ese correo los códigos de todas las compras en este álbum.', cancel: 'Cancelar', go: 'Desbloquear y descargar', send: 'Enviar mis códigos', busy: 'Comprobando' },
  saved: { title: 'Guarda tu código de desbloqueo', line: 'También está en tu correo. Abre estas fotos otra vez cuando quieras.', copy: 'Copiar', copied: 'Copiado', close: 'Cerrar' },
  pay: (n) => `Comprar ${n} foto${s(n)}`,
  archive: { title: 'Este álbum está archivado', line: (p) => `Los álbumes se cierran a los 6 meses. Paga ${p} para abrirlo otros 6 meses.`, go: (p) => `Abrirlo por ${p}`, pay: 'Abrir álbum' },
  notices: {
    enterCode: 'Escribe el código de tu álbum.', badCode: 'No conocemos este código. Revísalo e inténtalo de nuevo.', loadFailed: 'El álbum no se cargó. Inténtalo de nuevo.', badLink: 'Este enlace de álbum no es válido.', openFailed: 'No pudimos abrir este álbum. Revisa tu conexión e inténtalo de nuevo.',
    noMatch: 'No encontramos fotos. Prueba con una foto más clara.', unreadable: 'No podemos abrir esta imagen. Elige una foto JPG o PNG.', scanFailed: 'La búsqueda no terminó. Revisa tu conexión e inténtalo de nuevo.',
    notInvited: 'Este correo no está invitado a este álbum.', requestFailed: 'No pudimos enviar el código. Inténtalo de nuevo.', offline: 'No hay conexión. Inténtalo de nuevo.', wrongCode: 'Ese código no es correcto. Inténtalo de nuevo.', oldCode: 'Ese código es demasiado antiguo. Pide uno nuevo.',
    pickOne: 'Elige primero al menos una foto.', atMost: (n) => `Este álbum te regala ${n} foto${s(n)} nueva${s(n)}, y no más.`, preparing: 'Preparando tu pago', notIdentified: 'No pudimos preparar tu pago. Inténtalo de nuevo.', payNotStarted: 'El pago no pudo empezar.', payCancelled: 'Pago cancelado. Tu selección no ha cambiado.',
    freeDownloading: (n) => `Descargando ${n} foto${s(n)}. Tu enlace sigue abierto, vuelve cuando quieras.`, extrasConfirm: (n) => `${n} de tus fotos ${n === 1 ? 'es extra' : 'son extra'}. Confirma para seguir.`, payExtras: (p, n) => `Paga ${p} por ${n} foto${s(n)} extra y descárgalo todo.`, extrasDone: (n) => `Pago recibido. ${n} foto${s(n)} extra desbloqueada${s(n)}, descargando.`,
    alreadyYours: 'Estas fotos ya son tuyas.', noAlbum: 'Perdimos el álbum. Busca de nuevo.', downloadRefused: 'Esta descarga fue rechazada. Abre la página otra vez o usa tu código de desbloqueo.', downloadFailed: 'La descarga no funcionó. Inténtalo de nuevo.',
    recording: 'Pago recibido. Registrando tu compra', waiting: 'Esperando la confirmación del servicio de pago. Puede tardar un minuto.', notFinal: (why) => `Aún no pudimos terminar tu compra${why ? `: ${why}` : ''}. Si te cobraron, tu pago está a salvo. No pagues otra vez: busca un código de desbloqueo en tu correo o contacta con soporte.`,
    downloadingAll: 'Descargando tus fotos', doneWithCode: (c) => `Listo. Guarda tu código de desbloqueo: ${c}`, done: 'Listo.', yoursDownloading: 'Ya son tuyas. Descargando', someYours: (a, b) => `${a} ya son tuyas. Seguimos con las otras ${b}.`,
    nameMissing: 'Escribe tu nombre.', emailWrong: 'Escribe un correo válido.', detailsFailed: 'No pudimos comprobar tus datos. Inténtalo de nuevo.', boughtBefore: 'Este correo ya compró fotos aquí. Enviamos sus códigos de desbloqueo a tu bandeja; usa uno para descargarlas de nuevo.',
    albumFirst: 'Abre primero un álbum, con su código o un selfie.', enterUnlock: 'Escribe tu código de desbloqueo.', unlockFailed: 'Ese código no abrió nada. Revísalo e inténtalo de nuevo.', unlocked: (n) => `${n} foto${s(n)} desbloqueada${s(n)}. Descargando`, noPurchases: 'No encontramos ninguna compra con este correo.', codesSent: 'Si este correo compró fotos aquí, le enviamos los códigos de desbloqueo. Escribe un código para descargar.', unlockEmailFailed: 'No pudimos buscar ese correo. Inténtalo de nuevo.',
    needsAlbumCode: 'Esta foto no se puede comprar aquí. Abre su álbum con el código del álbum para comprarla.',
  },
};

export const FIND: Record<'en' | 'fr' | 'es', FindCopy> = { en, fr, es };
export function useFindCopy(): FindCopy {
  const { locale } = useLanguage();
  return FIND[locale as 'en' | 'fr' | 'es'] ?? en;
}
