import { createHash } from 'node:crypto';
import type { Photographer, PhotographerCard } from '@/lib/APIs/public/get-photographers/route';
import { faceOf } from '../../user/photographers/crop';
import { everybody } from '../../user/photographers/roster';
import { inTurn } from '../../user/photographers/turn';

/** The backend names the small picture after the address of the original (ThumbnailService.cardPicture): Java's UUID.nameUUIDFromBytes. */
export function cardName(url: string): string | null {
  const path = url.split('/uploads')[1];
  if (!path) return null;
  const b = createHash('md5').update(path, 'utf8').digest();
  b[6] = (b[6] & 0x0f) | 0x30; b[8] = (b[8] & 0x3f) | 0x80;
  return `card-${b.toString('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')}.jpg`;
}

/**
 * The person as the directory knows them, which small picture belongs to which of their photos, and five others who come by turns: another
 * day, other people, so everybody is met.
 */
export async function around(id: string, person: Promise<Photographer | null>): Promise<{ initial: Photographer | null; card: PhotographerCard | null; small: Record<string, string>; others: PhotographerCard[] }> {
  const [all, who] = await Promise.all([everybody(), person]), day = Math.floor(Date.now() / 86_400_000), card = all.find((p) => p.id === id) ?? null;
  const there = new Map((card?.pictures ?? []).map((u) => [u.slice(u.lastIndexOf('/') + 1), u])), small: Record<string, string> = {};
  for (const url of [who?.coverPicture, ...(who?.projects ?? []).map((p) => p.projectImage || p.images?.[0])]) { const n = url && cardName(url), t = n && there.get(n); if (url && t) small[url] = t; }
  return { initial: who, card, small, others: inTurn(all.filter((p) => p.id !== id && faceOf(p.avatar)), day + id.charCodeAt(0)).slice(0, 5) };
}
