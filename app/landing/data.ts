import type { CardPage } from '@/lib/APIs/public/get-photographers/route';
import type { PublicEvent } from '@/lib/APIs/public/get-events/route';
import type { ExploreItem } from '@/app/explore/exploreApi';
import { withWork, type Card } from './cards';
import { fetchDirectoryFacts } from '@/lib/seo/seo';

/** What the landing page says about real people and places comes from here, read on the server and refreshed every ten minutes. */
export interface Town { name: string; count: number; people: Card[] }
export interface LandingData {
  total: number;
  categories: string[];
  cards: Card[];
  towns: Town[];
  events: PublicEvent[] | null;
  explore: ExploreItem[];
}

const BASE = (process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_API_URL || 'https://backend.connekyt.com').replace(/\/+$/, '');
const CARDS = '/api/remote/public/photographers/cards';

async function get<T>(path: string): Promise<T | null> {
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
    fetchDirectoryFacts(),
    get<CardPage>(`${CARDS}?page=0&size=28`),
    get<{ content?: PublicEvent[] }>('/api/remote/public/events/list?page=0&size=12&sortColumn=eventDate&sortDirection=desc'),
    get<{ items?: ExploreItem[] }>('/api/public/explore/feed?size=12&currency=RWF'),
  ]);
  const towns = await Promise.all((facts?.locations ?? []).map(async (name) => {
    const page = await get<CardPage>(`${CARDS}?page=0&size=4&location=${encodeURIComponent(name)}`);
    return { name, count: page?.totalElements ?? 0, people: page?.content ?? [] };
  }));
  return {
    total: facts?.total ?? 0,
    categories: facts?.categories ?? [],
    cards: withWork(first?.content),
    towns: towns.filter((t) => t.count > 0),
    events: events ? (events.content ?? []) : null,
    explore: explore?.items ?? [],
  };
}
