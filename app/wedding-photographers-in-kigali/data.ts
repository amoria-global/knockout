import type { CardPage } from '@/lib/APIs/public/get-photographers/route';
import { work, type Card } from '@/app/landing/cards';
import { lastGood } from '@/app/landing/data';
import { byPrice, isPhoto } from '@/app/landing/feature';
import { slugsFor } from '@/lib/seo/publicOnly';
import { fetchSitemapFeed } from '@/lib/seo/seo';
import { weddingFirst, weddingRank } from './weddings';
import { figures, type Kigali, type Person } from './data-shape';

const BASE = (process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_API_URL || 'https://backend.connekyt.com').replace(/\/+$/, '');
async function page(n: number): Promise<CardPage | null> {
  try {
    const res = await fetch(`${BASE}/api/remote/public/photographers/cards?page=${n}&size=50&location=Kigali&category=Wedding`, { headers: { Accept: 'application/json' }, next: { revalidate: 600 }, signal: AbortSignal.timeout(8000) });
    const j = res.ok ? ((await res.json()) as { action?: number; data?: CardPage }) : null;
    return j?.action === 1 ? (j.data ?? null) : null;
  } catch { return null; }
}

/** Every figure on the page is counted here from the directory, every ten minutes. */
export async function fetchKigali(): Promise<Kigali | null> {
  const first = await page(0);
  const rest = first ? await Promise.all(Array.from({ length: Math.min(6, (first.totalPages ?? 1) - 1) }, (_, i) => page(i + 1))) : [];
  if (!first || rest.includes(null)) return lastGood<Kigali>('kigali-wedding', null);
  const cards: Card[] = [first, ...(rest as CardPage[])].flatMap((p) => p.content);
  const slugs = await slugsFor(cards.map((c) => c.id), fetchSitemapFeed);
  const show = async (c: Card): Promise<Person | null> => {
    let photo = '';
    for (const url of weddingFirst(work(c))) if (await isPhoto(url)) { photo = url; break; }
    if (!photo) return null; // a logo says nothing about the work
    const currency = c.currency ?? 'RWF';
    // Under this is a slip of the keyboard, not a price.
    const real = (c.startingPrice ?? 0) >= (currency === 'RWF' ? 10_000 : 10);
    return { id: c.id, name: c.name ?? '', photo, price: real ? c.startingPrice! : null, currency, href: slugs[c.id] ? `/photographers/${slugs[c.id]}` : `/user/photographers/view-profile?id=${c.id}` };
  };
  const people: Person[] = [], order = byPrice(cards) // low, middle and high prices in turn, everybody once
    .map((c, i) => ({ c, i, r: weddingRank(work(c)) })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.c);
  for (let i = 0; i < order.length; i += 10) people.push(...(await Promise.all(order.slice(i, i + 10).map(show))).filter((p): p is Person => !!p));
  // In RWF only, so that like is compared with like.
  return lastGood('kigali-wedding', { total: cards.length, people, ...figures(people.flatMap((p) => (p.currency === 'RWF' && p.price ? [p.price] : []))) });
}
