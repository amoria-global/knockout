import type { CardPage, PhotographerCard } from '@/lib/APIs/public/get-photographers/route';
import { niceName } from '../../explore/exploreTitles';
import { faceOf, standsWell } from './crop';

export interface Person { id: string; name: string; face: string; city: string; kinds: string[]; work: string[] }

/** The name at the front is written by hand, and capitals cannot be read in a pen: "TUYISHIME Pierre" is "Tuyishime Pierre". */
export const inPen = (name: string) => name.replace(/\p{Lu}{4,}/gu, (w) => w[0] + w.slice(1).toLowerCase());

/** Everybody gets a turn at the front: the order changes with the day, the same for all visitors, so the page can be kept for a while. */
const turn = (id: string, day: number) => { let h = day * 2654435761 >>> 0; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };

/** Who stands in the line-up: people, not logos, whose picture is sharp enough to be seen large. */
export function lineUp(cards: PhotographerCard[], day: number, n = 10): Person[] {
  return cards
    .filter((c) => standsWell(faceOf(c.avatar)))
    // Somebody who shows work is more use to a visitor than somebody who does not.
    .sort((a, b) => Number((b.pictures?.length ?? 0) > 1) - Number((a.pictures?.length ?? 0) > 1) || turn(a.id, day) - turn(b.id, day))
    .slice(0, n)
    .map((c) => ({ id: c.id, name: inPen(niceName(c.name)), face: c.avatar!, city: c.city ?? '', kinds: (c.specialties ?? []).slice(0, 3), work: [...new Set(c.pictures ?? [])].filter((p) => p !== c.avatar).slice(0, 4) }));
}

const BASE = (process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_API_URL || 'https://backend.connekyt.com').replace(/\/+$/, '');
/** The whole directory, for the line-up. Empty when the backend does not answer: the page then begins with the list. */
export async function everybody(): Promise<PhotographerCard[]> {
  const out: PhotographerCard[] = [];
  try {
    for (let page = 0; page < 6; page++) {
      const r = await fetch(`${BASE}/api/remote/public/photographers/cards?page=${page}&size=50&sort=newest`, { next: { revalidate: 600 }, signal: AbortSignal.timeout(4000) });
      const j = r.ok ? ((await r.json()) as { action?: number; data?: CardPage }) : null;
      if (j?.action !== 1 || !j.data) break;
      out.push(...j.data.content);
      if (page + 1 >= j.data.totalPages) break;
    }
  } catch { /* what came is used */ }
  return out;
}
