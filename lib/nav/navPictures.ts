import type { CardPage } from '@/lib/APIs/public/get-photographers/route';
import { work, type Card } from '@/app/landing/cards';
import { isPhoto } from '@/app/landing/feature';

/** The pictures beside the navbar's menus. Every one is what its link leads to: a photographer of that kind. */
export interface NavPictures { works: Record<string, string> }

const BASE = (process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_API_URL || 'https://backend.connekyt.com').replace(/\/+$/, '');
async function ask<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(BASE + path, { headers: { Accept: 'application/json' }, next: { revalidate: 600 }, signal: AbortSignal.timeout(6000) });
    const j = res.ok ? ((await res.json()) as { action?: number; data?: T }) : null;
    return j?.action === 1 ? (j.data ?? null) : null;
  } catch { return null; }
}

/** Those who do little else come first, because their work says most about that kind. */
export const specialists = (cards: Card[]) => cards.filter((c) => c.pictures?.length).sort((a, b) => (a.specialties?.length ?? 9) - (b.specialties?.length ?? 9));

/** One photo for each kind, from a different photographer each time. A logo is passed over. */
export async function pickWorks(byKind: [string, Card[]][], photo: (url: string) => Promise<boolean> = isPhoto): Promise<Record<string, string>> {
  const out: Record<string, string> = {}, used = new Set<string>();
  for (const [kind, cards] of byKind) {
    for (const c of specialists(cards).filter((x) => !used.has(x.id)).slice(0, 8)) {
      let found = '';
      for (const url of work(c)) if (await photo(url)) { found = url; break; }
      if (found) { out[kind.toLowerCase()] = found; used.add(c.id); break; }
    }
  }
  return out;
}

export async function navPictures(): Promise<NavPictures> {
  const options = await ask<{ categories?: string[] }>('/api/remote/public/photographers/cards/options');
  const byKind = await Promise.all((options?.categories ?? []).map(async (k): Promise<[string, Card[]]> =>
    [k, (await ask<CardPage>(`/api/remote/public/photographers/cards?page=0&size=50&category=${encodeURIComponent(k)}`))?.content ?? []]));
  return { works: await pickWorks(byKind) };
}
