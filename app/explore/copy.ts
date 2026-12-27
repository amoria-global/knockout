'use client';
import { useLanguage } from '../providers/LanguageProvider';

/** The words that came with the new page. The rest of Explore's words are in messages/*.json under "explore". */
const en = {
  /** Kinds of photos by the name the server gives them, where its English label is not enough. */
  kinds: {} as Record<string, string>,
  title: 'Photos and clips worth *keeping*.', line: 'Made by photographers in Rwanda. Drag the wall, open what you love, and get the original in your inbox.',
  drag: 'Drag to wander', stop: 'Stop the wall', go: 'Let the wall drift',
  wall: 'See it on a wall', photo: 'Back to the photo', onWall: (t: string) => `${t}, framed on a living room wall`,
  makers: 'The people behind the _lens_.', basket: 'Your basket', open: 'Open basket', inBasket: (n: number) => `${n} in your basket`,
  how: 'Yours in three _steps_.',
  notes: [
    { name: 'Look closely', text: 'Every photo and clip has a signed preview. Open it large, or hang it on a wall before you decide.' },
    { name: 'One basket', text: 'Collect from as many creators as you like and pay once, by Mobile Money or card. No account needed.' },
    { name: 'The original, by email', text: 'You get the full file without marks, and a code that opens your purchase again. For personal use and your own social media.' },
  ],
  sell: 'Your best shot could be _here_.', sellLine: 'Set your price, keep your copyright and get paid when somebody buys.', sellGo: 'Sell your photos and clips',
};
type Copy = typeof en;
const fr: Copy = {
  kinds: { PRESS: 'Presse', NEWSPAPER: 'Journal', LUXURY: 'Luxe', DIPLOMATIC: 'Diplomatie', NATURE: 'Nature', ENVIRONMENT: 'Environnement', FASHION: 'Mode', SPORTS: 'Sport', ARCHITECTURE: 'Architecture', ART: 'Art', TRAVEL: 'Voyage', WILDLIFE: 'Animaux sauvages', FOOD: 'Cuisine', LIFESTYLE: 'Art de vivre', BUSINESS: 'Affaires', POLITICS: 'Politique', CULTURE: 'Culture', EDUCATION: 'Éducation', HEALTH: 'Santé', TECHNOLOGY: 'Technologie', AERIAL: 'Vues aériennes', ABSTRACT: 'Abstrait' },
  title: 'Des photos et clips à *garder*.', line: 'Faits par des photographes au Rwanda. Faites glisser le mur, ouvrez ce que vous aimez et recevez l’original par email.',
  drag: 'Glissez pour flâner', stop: 'Arrêter le mur', go: 'Laisser dériver le mur',
  wall: 'La voir au mur', photo: 'Revenir à la photo', onWall: (t) => `${t}, encadrée au mur d’un salon`,
  makers: 'Derrière l’_objectif_.', basket: 'Votre panier', open: 'Ouvrir le panier', inBasket: (n) => `${n} dans votre panier`,
  how: 'À vous en trois _étapes_.',
  notes: [
    { name: 'Regardez de près', text: 'Chaque photo et chaque clip a un aperçu signé. Ouvrez-le en grand ou accrochez-le au mur avant de choisir.' },
    { name: 'Un seul panier', text: 'Choisissez chez autant de créateurs que vous voulez et payez une fois, par Mobile Money ou par carte. Sans compte.' },
    { name: 'L’original par email', text: 'Vous recevez le fichier entier sans marque et un code qui rouvre votre achat. Pour un usage personnel et vos réseaux sociaux.' },
  ],
  sell: 'Votre meilleure image a sa place _ici_.', sellLine: 'Fixez votre prix, gardez vos droits et soyez payé quand quelqu’un achète.', sellGo: 'Vendre vos photos et clips',
};
const es: Copy = {
  kinds: { PRESS: 'Prensa', NEWSPAPER: 'Periódico', LUXURY: 'Lujo', DIPLOMATIC: 'Diplomacia', NATURE: 'Naturaleza', ENVIRONMENT: 'Medio ambiente', FASHION: 'Moda', SPORTS: 'Deporte', ARCHITECTURE: 'Arquitectura', ART: 'Arte', TRAVEL: 'Viajes', WILDLIFE: 'Fauna', FOOD: 'Gastronomía', LIFESTYLE: 'Estilo de vida', BUSINESS: 'Negocios', POLITICS: 'Política', CULTURE: 'Cultura', EDUCATION: 'Educación', HEALTH: 'Salud', TECHNOLOGY: 'Tecnología', AERIAL: 'Vistas aéreas', ABSTRACT: 'Abstracto' },
  title: 'Fotos y clips para *guardar*.', line: 'Hechos por fotógrafos en Ruanda. Arrastra el muro, abre lo que te guste y recibe el original en tu correo.',
  drag: 'Arrastra para pasear', stop: 'Parar el muro', go: 'Dejar que el muro se mueva',
  wall: 'Verla en una pared', photo: 'Volver a la foto', onWall: (t) => `${t}, enmarcada en la pared de un salón`,
  makers: 'Quién está tras la _cámara_.', basket: 'Tu cesta', open: 'Abrir la cesta', inBasket: (n) => `${n} en tu cesta`,
  how: 'Tuya en tres _pasos_.',
  notes: [
    { name: 'Mira de cerca', text: 'Cada foto y cada clip tiene una vista previa firmada. Ábrela en grande o cuélgala en una pared antes de decidir.' },
    { name: 'Una sola cesta', text: 'Elige de tantos creadores como quieras y paga una vez, con Mobile Money o tarjeta. Sin cuenta.' },
    { name: 'El original, por correo', text: 'Recibes el archivo completo sin marcas y un código que abre tu compra otra vez. Para uso personal y tus redes sociales.' },
  ],
  sell: 'Tu mejor foto podría estar _aquí_.', sellLine: 'Pon tu precio, conserva tus derechos y cobra cuando alguien compre.', sellGo: 'Vender tus fotos y clips',
};
export const EXPLORE: Record<'en' | 'fr' | 'es', Copy> = { en, fr, es };
export type ExploreCopy = Copy;
export function useExploreCopy(): Copy { const { locale } = useLanguage(); return EXPLORE[locale as 'en' | 'fr' | 'es'] ?? en; }
