import type { Air, Card, Face, Place } from './looks';
import type { Trouble } from './engine';

/** Every word of the video studio. The page may have no language around it (the phone app opens it by itself), so the language is handed in. */
const en = {
  title: 'Your video wish', close: 'Close the camera', love: 'With love',
  tabs: { looks: 'Colours', face: 'Face', place: 'Place', air: 'Magic', card: 'Card' },
  look: { real: 'As you are', golden: 'Golden hour', velvet: 'Velvet', rose: 'Rose', cinema: 'Cinema', dream: 'Dream', night: 'Kigali night', film: 'Old film', silver: 'Silver', sepia: 'Memory', fresh: 'Fresh', disco: 'Dance floor', poster: 'Poster' } as Record<string, string>,
  face: { none: 'Nothing', glow: 'Glow', crown: 'Crown', roses: 'Roses', hearts: 'Heart glasses', butterfly: 'Butterflies', smile: 'Smile!', kiss: 'Blow a kiss', party: 'Party hat', cap: 'Graduate', eyes: 'Big eyes' } as Record<Face, string>,
  place: { none: 'Where you are', blur: 'Soft room', event: 'At the event', gala: 'Gala night', stars: 'Under the stars', light: 'Stage light' } as Record<Place, string>,
  air: { none: 'Nothing', petals: 'Petals', love: 'Hearts', confetti: 'Gold paper', fireflies: 'Fireflies', snow: 'Snow' } as Record<Air, string>,
  card: { none: 'No card', letter: 'Letter', film: 'Film strip', lights: 'Theatre', garden: 'Garden', cinema: 'Subtitles' } as Record<Card, string>,
  hint: { smile: 'Smile, then laugh', kiss: 'Blow them a kiss' } as Partial<Record<Face, string>>,
  start: 'Record', stop: 'Stop', pause: 'Pause', go: 'Go on', strength: 'How much', skin: 'Soft skin',
  tools: { turn: 'Turn', timer: 'Timer', music: 'Music', lamp: 'Light', ideas: 'Ideas', shape: 'Shape' }, wide: 'For a big screen', tall: 'For phones', off: 'off',
  opening: 'Opening your camera', fetching: (n: number) => `Getting ready, ${n} %`, notHere: 'This effect does not work on this phone.', notNow: 'It could not be fetched. Check your connection and tap it again.', blind: 'Only your voice was recorded. Please record it once more.',
  left: (n: number) => `${n} seconds left`, ideas: ['Say their name first.', 'What do you love most about them?', 'Tell one moment you will never forget.', 'What do you wish them for the years to come?', 'End with a smile. We sign it for you.'],
  done: ['That was', 'beautiful'], doneLine: 'Watch it once. Your name is at the end.', send: 'Send Video', again: 'Record again', save: 'Save', play: 'Play your video',
  pick: 'Choose a video instead', long: (n: number) => `That video is too long. It can be at most ${n} seconds.`, badFile: 'We could not open that video. Please choose another one.', retry: 'Try again',
  bad: { none: ['', ''], denied: ['The camera is *switched off*', 'Allow the camera and the microphone for this page: tap the sign beside the address, or open the settings of your phone.'], busy: ['The camera is *busy*', 'Another app or tab is using it. Close that one, then try again.'], missing: ['No camera *here*', 'We found no camera on this device. You can still choose a video.'], unsafe: ['The camera did not *open*', 'This browser does not let us use it. You can still choose a video.'] } as Record<Trouble, [string, string]>,
  leave: ['Leave without *sending*?', 'Your video will be gone.'], leaveYes: 'Leave', leaveNo: 'Stay',
};
export type StudioWords = typeof en;
const fr: StudioWords = {
  title: 'Votre vœu en vidéo', close: 'Fermer la caméra', love: 'Avec amour',
  tabs: { looks: 'Couleurs', face: 'Visage', place: 'Lieu', air: 'Magie', card: 'Carte' },
  look: { real: 'Au naturel', golden: 'Heure dorée', velvet: 'Velours', rose: 'Rose', cinema: 'Cinéma', dream: 'Rêve', night: 'Nuit de Kigali', film: 'Vieux film', silver: 'Argent', sepia: 'Souvenir', fresh: 'Frais', disco: 'Piste de danse', poster: 'Affiche' },
  face: { none: 'Rien', glow: 'Éclat', crown: 'Couronne', roses: 'Roses', hearts: 'Lunettes cœur', butterfly: 'Papillons', smile: 'Souriez !', kiss: 'Un baiser', party: 'Chapeau de fête', cap: 'Diplôme', eyes: 'Grands yeux' },
  place: { none: 'Où vous êtes', blur: 'Fond doux', event: 'À l’événement', gala: 'Soir de gala', stars: 'Sous les étoiles', light: 'Lumière de scène' },
  air: { none: 'Rien', petals: 'Pétales', love: 'Cœurs', confetti: 'Papier doré', fireflies: 'Lucioles', snow: 'Neige' },
  card: { none: 'Sans carte', letter: 'Lettre', film: 'Pellicule', lights: 'Théâtre', garden: 'Jardin', cinema: 'Sous-titres' },
  hint: { smile: 'Souriez, puis riez', kiss: 'Envoyez un baiser' },
  start: 'Filmer', stop: 'Arrêter', pause: 'Pause', go: 'Continuer', strength: 'Intensité', skin: 'Peau douce',
  tools: { turn: 'Tourner', timer: 'Minuteur', music: 'Musique', lamp: 'Lumière', ideas: 'Idées', shape: 'Format' }, wide: 'Pour grand écran', tall: 'Pour téléphone', off: 'non',
  opening: 'Votre caméra s’ouvre', fetching: (n) => `Préparation, ${n} %`, notHere: 'Cet effet ne marche pas sur ce téléphone.', notNow: 'Impossible de le charger. Vérifiez votre connexion et touchez encore.', blind: 'Seule votre voix a été enregistrée. Filmez encore une fois, s’il vous plaît.',
  left: (n) => `Encore ${n} secondes`, ideas: ['Dites d’abord leur nom.', 'Qu’aimez-vous le plus chez eux ?', 'Racontez un moment que vous n’oublierez jamais.', 'Que leur souhaitez-vous pour les années à venir ?', 'Finissez par un sourire. Nous signons pour vous.'],
  done: ['C’était', 'magnifique'], doneLine: 'Regardez-la une fois. Votre nom est à la fin.', send: 'Envoyer la vidéo', again: 'Refaire', save: 'Garder', play: 'Lire votre vidéo',
  pick: 'Choisir une vidéo', long: (n) => `Cette vidéo est trop longue. Elle peut durer ${n} secondes au plus.`, badFile: 'Impossible d’ouvrir cette vidéo. Choisissez-en une autre.', retry: 'Réessayer',
  bad: { none: ['', ''], denied: ['La caméra est *bloquée*', 'Autorisez la caméra et le micro pour cette page : touchez le signe à côté de l’adresse, ou ouvrez les réglages du téléphone.'], busy: ['La caméra est *occupée*', 'Une autre application ou un autre onglet l’utilise. Fermez-la, puis réessayez.'], missing: ['Pas de caméra *ici*', 'Nous n’avons trouvé aucune caméra. Vous pouvez choisir une vidéo.'], unsafe: ['La caméra ne s’est pas *ouverte*', 'Ce navigateur ne nous laisse pas l’utiliser. Vous pouvez choisir une vidéo.'] },
  leave: ['Partir sans *envoyer* ?', 'Votre vidéo sera perdue.'], leaveYes: 'Partir', leaveNo: 'Rester',
};
const es: StudioWords = {
  title: 'Tu deseo en vídeo', close: 'Cerrar la cámara', love: 'Con amor',
  tabs: { looks: 'Colores', face: 'Rostro', place: 'Lugar', air: 'Magia', card: 'Tarjeta' },
  look: { real: 'Al natural', golden: 'Hora dorada', velvet: 'Terciopelo', rose: 'Rosa', cinema: 'Cine', dream: 'Sueño', night: 'Noche de Kigali', film: 'Película vieja', silver: 'Plata', sepia: 'Recuerdo', fresh: 'Fresco', disco: 'Pista de baile', poster: 'Cartel' },
  face: { none: 'Nada', glow: 'Brillo', crown: 'Corona', roses: 'Rosas', hearts: 'Gafas corazón', butterfly: 'Mariposas', smile: '¡Sonríe!', kiss: 'Lanza un beso', party: 'Gorro de fiesta', cap: 'Graduación', eyes: 'Ojos grandes' },
  place: { none: 'Donde estás', blur: 'Fondo suave', event: 'En el evento', gala: 'Noche de gala', stars: 'Bajo las estrellas', light: 'Luz de escenario' },
  air: { none: 'Nada', petals: 'Pétalos', love: 'Corazones', confetti: 'Papel dorado', fireflies: 'Luciérnagas', snow: 'Nieve' },
  card: { none: 'Sin tarjeta', letter: 'Carta', film: 'Cinta', lights: 'Teatro', garden: 'Jardín', cinema: 'Subtítulos' },
  hint: { smile: 'Sonríe y luego ríe', kiss: 'Lánzales un beso' },
  start: 'Grabar', stop: 'Parar', pause: 'Pausa', go: 'Seguir', strength: 'Intensidad', skin: 'Piel suave',
  tools: { turn: 'Girar', timer: 'Reloj', music: 'Música', lamp: 'Luz', ideas: 'Ideas', shape: 'Forma' }, wide: 'Para pantalla grande', tall: 'Para teléfonos', off: 'no',
  opening: 'Abriendo tu cámara', fetching: (n) => `Preparando, ${n} %`, notHere: 'Este efecto no funciona en este teléfono.', notNow: 'No se pudo cargar. Revisa tu conexión y tócalo otra vez.', blind: 'Solo se grabó tu voz. Grábalo una vez más, por favor.',
  left: (n) => `Quedan ${n} segundos`, ideas: ['Di primero su nombre.', '¿Qué es lo que más quieres de ellos?', 'Cuenta un momento que nunca olvidarás.', '¿Qué les deseas para los años que vienen?', 'Termina con una sonrisa. Nosotros firmamos por ti.'],
  done: ['Quedó', 'precioso'], doneLine: 'Míralo una vez. Tu nombre está al final.', send: 'Enviar vídeo', again: 'Grabar otra vez', save: 'Guardar', play: 'Ver tu vídeo',
  pick: 'Elegir un vídeo', long: (n) => `Ese vídeo es muy largo. Puede durar ${n} segundos como máximo.`, badFile: 'No pudimos abrir ese vídeo. Elige otro.', retry: 'Intentar otra vez',
  bad: { none: ['', ''], denied: ['La cámara está *apagada*', 'Permite la cámara y el micrófono para esta página: toca el signo junto a la dirección, o abre los ajustes del teléfono.'], busy: ['La cámara está *ocupada*', 'Otra aplicación o pestaña la está usando. Ciérrala e inténtalo otra vez.'], missing: ['Aquí no hay *cámara*', 'No encontramos ninguna cámara. Aún puedes elegir un vídeo.'], unsafe: ['La cámara no se *abrió*', 'Este navegador no nos deja usarla. Aún puedes elegir un vídeo.'] },
  leave: ['¿Salir sin *enviar*?', 'Tu vídeo se perderá.'], leaveYes: 'Salir', leaveNo: 'Quedarme',
};
export const studioWords = (locale?: string | null): StudioWords => (locale?.startsWith('fr') ? fr : locale?.startsWith('es') ? es : en);
export const ALL = { en, fr, es };
