import type { CardPage } from '@/lib/APIs/public/get-photographers/route';
import type { PublicEvent } from '@/lib/APIs/public/get-events/route';
import type { ExploreItem } from '@/app/explore/exploreApi';
import { SHEET, withWork, type Card } from './cards';
import { feature } from './feature';
import { slugsFor } from '@/lib/seo/publicOnly';
import { fetchDirectoryFacts, fetchSitemapFeed } from '@/lib/seo/seo';

/** What the landing page says about real people and places comes from here, read on the server and refreshed every ten minutes. */
export interface Town { name: string; count: number; people: Card[] }
export interface LandingData {
  total: number;
  categories: string[];
  cards: Card[];
  towns: Town[];
  events: PublicEvent[] | null;
  explore: ExploreItem[];
  /** The short address of everybody shown, so that a link goes straight to the profile and not through a redirect. */
  slugs: Record<string, string>;
}

const BASE = (process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_API_URL || 'https://backend.connekyt.com').replace(/\/+$/, '');
const CARDS = '/api/remote/public/photographers/cards';

/** One slow answer must not blank a section for the next ten minutes, so the last good answer stands in for up to six hours. */
const good = new Map<string, { value: unknown; at: number }>();
export function lastGood<T>(key: string, value: T | null | undefined, now = Date.now()): T | null {
  if (value != null) { good.set(key, { value, at: now }); return value; }
  const kept = good.get(key);
  return kept && now - kept.at < 6 * 3_600_000 ? (kept.value as T) : null;
}

const get = async <T,>(path: string) => lastGood<T>(path, await ask<T>(path));

async function ask<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(BASE + path, { headers: { Accept: 'application/json' }, next: { revalidate: 600 }, signal: AbortSignal.timeout(5000) });
    const j = res.ok ? ((await res.json()) as { action?: number; data?: T }) : null;
    return j?.action === 1 ? (j.data ?? null) : null;
  } catch {
    return null;
  }
}

export async function fetchLandingData(): Promise<LandingData> {
  const [facts, first, events, explore] = await Promise.all([
    fetchDirectoryFacts().catch(() => null).then((x) => lastGood('facts', x?.total ? x : null)),
    Promise.all([0, 1].map((p) => get<CardPage>(`${CARDS}?page=${p}&size=50`))),
    get<{ content?: PublicEvent[] }>('/api/remote/public/events/list?page=0&size=12&sortColumn=eventDate&sortDirection=desc'),
    get<{ items?: ExploreItem[] }>('/api/public/explore/feed?size=12&currency=RWF'),
  ]);
  const towns = await Promise.all((facts?.locations ?? []).map(async (name) => {
    const page = await get<CardPage>(`${CARDS}?page=0&size=4&location=${encodeURIComponent(name)}`);
    return { name, count: page?.totalElements ?? 0, people: page?.content ?? [] };
  }));
  const everybody = first.flatMap((p) => p?.content ?? []);
  const chosen = await feature(everybody, SHEET);
  const shown = chosen.length >= 6 ? chosen : withWork(everybody);
  const found = await slugsFor([...new Set([...shown, ...towns.flatMap((t) => t.people)].map((p) => p.id))], fetchSitemapFeed);
  return {
    total: facts?.total ?? 0,
    categories: facts?.categories ?? [],
    cards: shown,
    towns: towns.filter((t) => t.count > 0),
    events: events ? (events.content ?? []) : null,
    explore: explore?.items ?? [],
    slugs: lastGood('slugs', Object.keys(found).length ? found : null) ?? {},
  };
}
