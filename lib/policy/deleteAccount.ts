import type { ActiveLocale } from '@/i18n';

/**
 * How to delete an account: a section of the Privacy Policy. /user/delete-account leads here.
 *
 * Google Play wants a way to delete an account that works without the app, so this stays public, without a login. The words must match
 * what the server does (CustomerProfileController: the person is removed, the account is closed, money records stay). A promise that is
 * too big is worse than no section.
 */
export const DELETE_ACCOUNT_ID = 'delete-account';
export const PRIVACY_EMAIL = 'privacy@amoriaglobal.com';

interface Words { title: string; content: string; dashboard: string; email: string; subject: string; body: string }

const COPY: Record<ActiveLocale, Words> = {
  en: {
    title: 'Delete Your Account',
    content: `You can delete your Connekyt account for good at any time. You do not need the app for it.

1. In the app
It works at once. Sign in, open Profile, go to the bottom and press Delete account. Type DELETE to confirm.

2. On the web
It works at once. Sign in to your dashboard, open Preferences, then Security. Under Delete account, type DELETE and confirm.

3. By email
Use this if you cannot sign in. Write to ${PRIVACY_EMAIL} from the address of your account, with the subject "Account deletion request". Name the email address or phone number of the account, so that we can find it. We may ask you to show who you are first, so that nobody else can delete your account. We answer within 30 days.

Before you delete
An account cannot be deleted while there is money in the wallet, a withdrawal on its way, an unfinished booking, an open payment, booking money that is held, or a stream that is live or planned. The app and the dashboard show you what is in the way, and where to finish it.

What we delete
• Your name. It becomes "Deleted User".
• Your email address and phone number
• Your profile photo, cover photo and bio
• Your address and username
• Your password and your second sign-in step. Nobody can sign in any more.
• Photos you uploaded, selfies used to find your photos, and your identity documents

What we keep, and why
• Records of bookings, payments and payouts, because the law asks us to keep them for accounting and tax
• Records that Rwandan law or an open dispute asks for
These records no longer carry your name, your contact details or your photos.

Photos that a photographer took of you at an event belong to the gallery of that event. If you want those removed too, say so in your request.

This cannot be undone. After it you can no longer reach your bookings, the photos you bought, or your streams. If you only want fewer messages, change your notification settings instead.`,
    dashboard: 'Open the dashboard', email: 'Ask us by email', subject: 'Account deletion request',
    body: 'I would like my Connekyt account and personal data deleted.\n\nEmail or phone number on the account: \nFull name on the account: \n\nI understand that my account will be closed for good, and that money records are kept where the law requires it.',
  },
  fr: {
    title: 'Supprimer votre compte',
    content: `Vous pouvez supprimer votre compte Connekyt pour toujours, à tout moment. Vous n’avez pas besoin de l’application pour cela.

1. Dans l’application
L’effet est immédiat. Connectez-vous, ouvrez Profil, allez tout en bas et touchez Supprimer le compte. Écrivez DELETE pour confirmer.

2. Sur le web
L’effet est immédiat. Connectez-vous à votre tableau de bord, ouvrez Préférences, puis Sécurité. Sous Supprimer le compte, écrivez DELETE et confirmez.

3. Par e-mail
Choisissez ce chemin si vous ne pouvez pas vous connecter. Écrivez à ${PRIVACY_EMAIL} depuis l’adresse de votre compte, avec l’objet « Demande de suppression de compte ». Indiquez l’e-mail ou le numéro de téléphone du compte, pour que nous puissions le trouver. Nous pouvons d’abord vous demander de prouver qui vous êtes, pour que personne d’autre ne supprime votre compte. Nous répondons sous 30 jours.

Avant de supprimer
Un compte ne peut pas être supprimé tant qu’il y a de l’argent dans le portefeuille, un retrait en cours, une réservation non terminée, un paiement ouvert, l’argent d’une réservation encore gardé, ou un direct en cours ou prévu. L’application et le tableau de bord vous montrent ce qui bloque, et où le terminer.

Ce que nous supprimons
• Votre nom. Il devient « Deleted User ».
• Votre adresse e-mail et votre numéro de téléphone
• Votre photo de profil, votre photo de couverture et votre présentation
• Votre adresse et votre nom d’utilisateur
• Votre mot de passe et votre deuxième étape de connexion. Plus personne ne peut se connecter.
• Les photos que vous avez envoyées, les selfies utilisés pour trouver vos photos, et vos pièces d’identité

Ce que nous gardons, et pourquoi
• Les traces des réservations, des paiements et des versements, car la loi nous demande de les garder pour la comptabilité et les impôts
• Les documents demandés par la loi rwandaise ou par un litige ouvert
Ces traces ne portent plus votre nom, vos coordonnées ni vos photos.

Les photos qu’un photographe a prises de vous pendant un événement appartiennent à la galerie de cet événement. Si vous voulez aussi les faire retirer, dites-le dans votre demande.

Cela ne peut pas être annulé. Ensuite, vous n’avez plus accès à vos réservations, aux photos achetées ni à vos directs. Si vous voulez seulement moins de messages, changez plutôt vos réglages de notifications.`,
    dashboard: 'Ouvrir le tableau de bord', email: 'Nous écrire par e-mail', subject: 'Demande de suppression de compte',
    body: 'Je souhaite que mon compte Connekyt et mes données personnelles soient supprimés.\n\nE-mail ou numéro de téléphone du compte : \nNom complet du compte : \n\nJe comprends que mon compte sera fermé pour toujours, et que les traces des paiements sont gardées quand la loi l’exige.',
  },
  es: {
    title: 'Eliminar tu cuenta',
    content: `Puedes eliminar tu cuenta de Connekyt para siempre en cualquier momento. No necesitas la aplicación para hacerlo.

1. En la aplicación
Funciona al momento. Inicia sesión, abre Perfil, baja hasta el final y pulsa Eliminar cuenta. Escribe DELETE para confirmar.

2. En la web
Funciona al momento. Entra en tu panel, abre Preferencias y luego Seguridad. En Eliminar cuenta, escribe DELETE y confirma.

3. Por correo
Usa este camino si no puedes iniciar sesión. Escribe a ${PRIVACY_EMAIL} desde la dirección de tu cuenta, con el asunto «Solicitud de eliminación de cuenta». Indica el correo o el número de teléfono de la cuenta, para que podamos encontrarla. Podemos pedirte primero que demuestres quién eres, para que nadie más elimine tu cuenta. Respondemos en un plazo de 30 días.

Antes de eliminar
Una cuenta no se puede eliminar mientras haya dinero en la cartera, un retiro en camino, una reserva sin terminar, un pago abierto, dinero de una reserva retenido, o un directo en marcha o previsto. La aplicación y el panel te muestran qué lo impide y dónde terminarlo.

Lo que eliminamos
• Tu nombre. Pasa a ser «Deleted User».
• Tu correo y tu número de teléfono
• Tu foto de perfil, tu foto de portada y tu presentación
• Tu dirección y tu nombre de usuario
• Tu contraseña y tu segundo paso de inicio de sesión. Nadie puede entrar ya.
• Las fotos que subiste, los selfis usados para encontrar tus fotos y tus documentos de identidad

Lo que guardamos, y por qué
• Los registros de reservas, pagos y cobros, porque la ley nos pide guardarlos para la contabilidad y los impuestos
• Los registros que pida la ley de Ruanda o una disputa abierta
Estos registros ya no llevan tu nombre, tus datos de contacto ni tus fotos.

Las fotos que un fotógrafo te hizo en un evento pertenecen a la galería de ese evento. Si también quieres que se retiren, dilo en tu solicitud.

Esto no se puede deshacer. Después ya no podrás ver tus reservas, las fotos que compraste ni tus directos. Si solo quieres menos mensajes, cambia mejor tus ajustes de notificaciones.`,
    dashboard: 'Abrir el panel', email: 'Escríbenos por correo', subject: 'Solicitud de eliminación de cuenta',
    body: 'Quiero que se eliminen mi cuenta de Connekyt y mis datos personales.\n\nCorreo o número de teléfono de la cuenta: \nNombre completo de la cuenta: \n\nEntiendo que mi cuenta se cerrará para siempre, y que los registros de pagos se guardan cuando la ley lo exige.',
  },
};

export function deleteAccountSection(locale: string) {
  const w = COPY[locale as ActiveLocale] ?? COPY.en;
  return {
    id: DELETE_ACCOUNT_ID, title: w.title, content: w.content,
    links: [
      { label: w.dashboard, href: (process.env.NEXT_PUBLIC_DASHBOARD_URL || 'https://dashboard.connekyt.com').replace(/\/$/, '') },
      { label: w.email, href: `mailto:${PRIVACY_EMAIL}?subject=${encodeURIComponent(w.subject)}&body=${encodeURIComponent(w.body)}` },
    ],
  };
}
