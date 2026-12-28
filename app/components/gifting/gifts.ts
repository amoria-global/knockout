/** The gifts as they look here: one picture each (Microsoft Fluent 3D, MIT, docs/landing/ASSETS.md), the two colours of their light, and their names. */
export type GiftCode = 'FLOWER' | 'HEART' | 'APPLAUSE' | 'ROSE' | 'CONFETTI' | 'RING' | 'CAKE' | 'CAMERA' | 'DIAMOND' | 'CROWN' | 'ROCKET' | 'LION' | 'UNICORN' | 'FIREWORKS' | 'GIFT';
interface Look { a: string; b: string; en: string; fr: string; es: string }
export const LOOKS: Record<GiftCode, Look> = {
  FLOWER: { a: '#ff8fb8', b: '#c2316f', en: 'Flower', fr: 'Fleur', es: 'Flor' }, HEART: { a: '#ff4d6d', b: '#b3003a', en: 'Heart', fr: 'Cœur', es: 'Corazón' }, APPLAUSE: { a: '#ffc93c', b: '#c26a00', en: 'Applause', fr: 'Bravo', es: 'Aplauso' }, ROSE: { a: '#ff5a5f', b: '#8f0f24', en: 'Rose', fr: 'Rose', es: 'Rosa' },
  CONFETTI: { a: '#ff5fc4', b: '#3f5bd8', en: 'Confetti', fr: 'Confettis', es: 'Confeti' }, RING: { a: '#8fd8ff', b: '#5a4fcf', en: 'Ring', fr: 'Bague', es: 'Anillo' }, CAKE: { a: '#ffc27a', b: '#c4521d', en: 'Cake', fr: 'Gâteau', es: 'Tarta' }, CAMERA: { a: '#b9c6dc', b: '#3d4d6b', en: 'Camera', fr: 'Appareil photo', es: 'Cámara' },
  DIAMOND: { a: '#5fd4ff', b: '#1454c9', en: 'Diamond', fr: 'Diamant', es: 'Diamante' }, CROWN: { a: '#ffd23f', b: '#b26a00', en: 'Crown', fr: 'Couronne', es: 'Corona' }, ROCKET: { a: '#ff7a59', b: '#5b2bd1', en: 'Rocket', fr: 'Fusée', es: 'Cohete' }, LION: { a: '#ffae34', b: '#8a3b12', en: 'Lion', fr: 'Lion', es: 'León' },
  UNICORN: { a: '#f59bff', b: '#5a6bff', en: 'Unicorn', fr: 'Licorne', es: 'Unicornio' }, FIREWORKS: { a: '#ff5fa2', b: '#5a1fd1', en: 'Fireworks', fr: 'Feu d’artifice', es: 'Fuegos artificiales' }, GIFT: { a: '#ffcf4a', b: '#b8123f', en: 'Gift', fr: 'Cadeau', es: 'Regalo' },
};
/** A gift the catalogue may learn later has no picture here yet: it is shown as the wrapped one. */
export const codeOf = (code?: string | null): GiftCode => { const c = (code ?? '').toUpperCase(); return c in LOOKS ? (c as GiftCode) : 'GIFT'; };
export const artOf = (code?: string | null) => `/gifts/${codeOf(code).toLowerCase()}.webp`;
export function giftName(code: string | null | undefined, given: string | undefined, locale: string): string { const c = codeOf(code); return c === 'GIFT' && code ? given || LOOKS.GIFT.en : LOOKS[c][locale === 'fr' || locale === 'es' ? locale : 'en']; }

export interface LiveGiftEvent {
  /** The chat row, one for each confirmed gift. */
  id: string; sender: string; avatar?: string; code: string | null; name: string; emoji: string; amountUsd: number | null; big: boolean; /** The words sent with it. */ message?: string; /** Sent from this browser. */ mine?: boolean;
}
/** How much room a gift takes: beside the picture, over the picture, or over everything. */
export const sizeOf = (g: Pick<LiveGiftEvent, 'amountUsd' | 'big'>): 'small' | 'middle' | 'big' => (g.big || (g.amountUsd ?? 0) >= 75 ? 'big' : (g.amountUsd ?? 0) >= 10 ? 'middle' : 'small');

/** A row of the stream chat as a gift. Old rows and broken details are tolerated; null when it is no gift. */
export function parseGiftChatRow(row: { id?: string | number; chatType?: string; viewerUsername?: string; viewerAvatar?: string; message?: string; giftMeta?: string | null }): LiveGiftEvent | null {
  if ((row.chatType || '').toUpperCase() !== 'GIFT' || row.id == null) return null;
  let m: Record<string, unknown> = {};
  try { const parsed: unknown = row.giftMeta ? JSON.parse(row.giftMeta) : null; if (parsed && typeof parsed === 'object') m = parsed as Record<string, unknown>; } catch { /* an old row */ }
  const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : ''), sum = m.amountUsd === null || m.amountUsd === undefined || m.amountUsd === '' ? NaN : Number(m.amountUsd);
  return { id: String(row.id), sender: text(m.senderName) || row.viewerUsername || 'A viewer', avatar: row.viewerAvatar || undefined, code: text(m.code) || null, name: text(m.name) || 'Gift', emoji: text(m.emoji) || '🎁', amountUsd: Number.isFinite(sum) ? sum : null, big: m.bigAnimation === true, message: text(m.message) || undefined };
}

export interface Giver { name: string; avatar?: string; gifts: string[]; total: number }
/** Who gave most. A sum is never shown, only the order and the gifts themselves. */
export function topGivers(all: LiveGiftEvent[], n = 3): Giver[] {
  const by = new Map<string, Giver>();
  for (const g of all) { const it = by.get(g.sender) ?? { name: g.sender, avatar: g.avatar, gifts: [], total: 0 }; it.gifts.push(codeOf(g.code)); it.total += g.amountUsd ?? 0; it.avatar ??= g.avatar; by.set(g.sender, it); }
  return [...by.values()].filter((x) => !/^a viewer$/i.test(x.name)).sort((x, y) => y.total - x.total || y.gifts.length - x.gifts.length).slice(0, n);
}
