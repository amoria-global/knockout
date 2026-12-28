'use client';
import { PEOPLE } from '../../user/photographers/copy';
import { useLanguage } from '../../providers/LanguageProvider';

const en = {
  back: 'All photographers', book: 'Book', bookWho: (n: string) => `Book ${n}`, save: 'Save', saved: 'Saved', share: 'Share', copied: 'Link copied', notCopied: 'Copy the address from your browser', from: (d: string) => `On Connekyt since ${d}`, booked: 'Booked today', next: (d: string) => `free again on ${d}`,
  speaks: 'Speaks', langs: { EN: 'English', FR: 'French', RW: 'Kinyarwanda', SWA: 'Swahili', SPA: 'Spanish', CHI: 'Chinese' } as Record<string, string>, and: 'and', rated: (r: string, n: number) => `${r} out of 5, ${n === 1 ? '1 review' : `${n} reviews`}`, jobs: (n: number) => (n === 1 ? '1 event done here' : `${n} events done here`),
  portrait: (n: string) => `Portrait of ${n}`, look: (t: string) => `Look at "${t}" large`, stop: 'Hold the photos still', go: 'Let the photos move',
  work: 'The *work*', workLine: (n: number) => (n === 1 ? 'One photo, chosen by the photographer.' : `${n} photos, chosen by the photographer.`), untitled: 'Photo',
  offer: 'What you can *book*', offerLine: 'Choose one, then a day. You see the price before you decide.', hoursWord: (n: number): string => (n === 1 ? 'hour' : 'hours'), photosWord: (n: number): string => (n === 1 ? 'photo' : 'photos'), videosWord: (n: number): string => (n === 1 ? 'video' : 'videos'), daysWord: (n: number): string => (n === 1 ? 'day to deliver' : 'days to deliver'), studio: 'In the studio', live: 'Live stream', more: (n: number) => `and ${n} more`, see: 'See price and book', seeWho: (n: string) => `${n}: see price and book`, ask: 'Something else?', askLine: 'Say what you need and what you can pay. The photographer answers you.',
  free: 'Which day is *yours*?', freeLine: 'Tap a free day to book it. A line through a day means it is taken.', part: 'some hours are taken', taken: 'taken', prev: 'Month before', after: 'Next month',
  story: 'Who is *behind* the camera?', path: 'Where they have worked', since: 'today', learned: 'Education', said: 'What clients say', contact: 'Contact', show: 'Show',
  others: 'Meet *others*', othersLine: 'Everybody has their own eye.', all: 'See everybody', close: 'Close', prevPic: 'Photo before', nextPic: 'Next photo', of: (i: number, n: number) => `${i} of ${n}`,
  lost: 'This page did not load', lostLine: 'Check your connection and try again.', again: 'Try again', gone: 'We cannot find this photographer', goneLine: 'The page may have moved. Everybody else is still here.', pending: 'This profile is not open yet', pendingLine: 'Our team is still looking at it. Come back soon, or meet somebody else now.',
};
type Copy = typeof en;
const fr: Copy = {
  back: 'Tous les photographes', book: 'Réserver', bookWho: (n) => `Réserver ${n}`, save: 'Garder', saved: 'Gardé', share: 'Partager', copied: 'Lien copié', notCopied: 'Copiez l’adresse depuis votre navigateur', from: (d) => `Sur Connekyt depuis ${d}`, booked: 'Pris aujourd’hui', next: (d) => `libre à nouveau le ${d}`,
  speaks: 'Parle', langs: { EN: 'anglais', FR: 'français', RW: 'kinyarwanda', SWA: 'swahili', SPA: 'espagnol', CHI: 'chinois' }, and: 'et', rated: (r, n) => `${r} sur 5, ${n} avis`, jobs: (n) => (n === 1 ? '1 événement fait ici' : `${n} événements faits ici`),
  portrait: (n) => `Portrait de ${n}`, look: (t) => `Voir « ${t} » en grand`, stop: 'Arrêter les photos', go: 'Faire bouger les photos',
  work: 'Le *travail*', workLine: (n) => (n === 1 ? 'Une photo, choisie par le photographe.' : `${n} photos, choisies par le photographe.`), untitled: 'Photo',
  offer: 'Ce que vous pouvez *réserver*', offerLine: 'Choisissez une formule, puis un jour. Vous voyez le prix avant de décider.', hoursWord: (n) => (n === 1 ? 'heure' : 'heures'), photosWord: (n) => (n === 1 ? 'photo' : 'photos'), videosWord: (n) => (n === 1 ? 'vidéo' : 'vidéos'), daysWord: (n) => (n === 1 ? 'jour de livraison' : 'jours de livraison'), studio: 'En studio', live: 'Diffusion en direct', more: (n) => `et ${n} de plus`, see: 'Voir le prix et réserver', seeWho: (n) => `${n} : voir le prix et réserver`, ask: 'Autre chose ?', askLine: 'Dites ce qu’il vous faut et votre budget. Le photographe vous répond.',
  free: 'Quel jour est le *vôtre* ?', freeLine: 'Touchez un jour libre pour le réserver. Un jour barré est déjà pris.', part: 'quelques heures sont prises', taken: 'pris', prev: 'Mois précédent', after: 'Mois suivant',
  story: 'Qui est *derrière* l’appareil ?', path: 'Son parcours', since: 'aujourd’hui', learned: 'Formation', said: 'Ce que disent les clients', contact: 'Contact', show: 'Montrer',
  others: 'Rencontrez les *autres*', othersLine: 'Chacun a son regard.', all: 'Voir tout le monde', close: 'Fermer', prevPic: 'Photo précédente', nextPic: 'Photo suivante', of: (i, n) => `${i} sur ${n}`,
  lost: 'La page ne s’est pas chargée', lostLine: 'Vérifiez votre connexion et réessayez.', again: 'Réessayer', gone: 'Ce photographe est introuvable', goneLine: 'La page a peut-être changé d’adresse. Tous les autres sont toujours là.', pending: 'Ce profil n’est pas encore ouvert', pendingLine: 'Notre équipe le regarde encore. Revenez bientôt, ou rencontrez quelqu’un d’autre.',
};
const es: Copy = {
  back: 'Todos los fotógrafos', book: 'Reservar', bookWho: (n) => `Reservar a ${n}`, save: 'Guardar', saved: 'Guardado', share: 'Compartir', copied: 'Enlace copiado', notCopied: 'Copia la dirección desde tu navegador', from: (d) => `En Connekyt desde ${d}`, booked: 'Ocupado hoy', next: (d) => `libre otra vez el ${d}`,
  speaks: 'Habla', langs: { EN: 'inglés', FR: 'francés', RW: 'kiñaruanda', SWA: 'suajili', SPA: 'español', CHI: 'chino' }, and: 'y', rated: (r, n) => `${r} de 5, ${n === 1 ? '1 reseña' : `${n} reseñas`}`, jobs: (n) => (n === 1 ? '1 evento hecho aquí' : `${n} eventos hechos aquí`),
  portrait: (n) => `Retrato de ${n}`, look: (t) => `Ver "${t}" en grande`, stop: 'Parar las fotos', go: 'Mover las fotos',
  work: 'El *trabajo*', workLine: (n) => (n === 1 ? 'Una foto, elegida por el fotógrafo.' : `${n} fotos, elegidas por el fotógrafo.`), untitled: 'Foto',
  offer: 'Lo que puedes *reservar*', offerLine: 'Elige un paquete y luego un día. Ves el precio antes de decidir.', hoursWord: (n) => (n === 1 ? 'hora' : 'horas'), photosWord: (n) => (n === 1 ? 'foto' : 'fotos'), videosWord: (n) => (n === 1 ? 'video' : 'videos'), daysWord: (n) => (n === 1 ? 'día de entrega' : 'días de entrega'), studio: 'En el estudio', live: 'En directo', more: (n) => `y ${n} más`, see: 'Ver precio y reservar', seeWho: (n) => `${n}: ver precio y reservar`, ask: '¿Otra cosa?', askLine: 'Di qué necesitas y cuánto puedes pagar. El fotógrafo te responde.',
  free: '¿Qué día es el *tuyo*?', freeLine: 'Toca un día libre para reservarlo. Un día tachado ya está ocupado.', part: 'algunas horas están ocupadas', taken: 'ocupado', prev: 'Mes anterior', after: 'Mes siguiente',
  story: '¿Quién está *detrás* de la cámara?', path: 'Dónde ha trabajado', since: 'hoy', learned: 'Formación', said: 'Lo que dicen los clientes', contact: 'Contacto', show: 'Mostrar',
  others: 'Conoce a *otros*', othersLine: 'Cada uno tiene su mirada.', all: 'Ver a todos', close: 'Cerrar', prevPic: 'Foto anterior', nextPic: 'Foto siguiente', of: (i, n) => `${i} de ${n}`,
  lost: 'La página no se cargó', lostLine: 'Revisa tu conexión e inténtalo de nuevo.', again: 'Intentar de nuevo', gone: 'No encontramos a este fotógrafo', goneLine: 'Puede que la página haya cambiado. Todos los demás siguen aquí.', pending: 'Este perfil aún no está abierto', pendingLine: 'Nuestro equipo todavía lo revisa. Vuelve pronto, o conoce a otra persona ahora.',
};
export const PROFILE = { en, fr, es };
export type ProfileCopy = Copy;
export function useProfileCopy() { const { locale } = useLanguage(), k = (locale in PROFILE ? locale : 'en') as keyof typeof PROFILE; return { c: PROFILE[k], kind: PEOPLE[k].kindName, locale: k === 'en' ? 'en-GB' : k }; }
