import type { SitemapFeed, SluggableType } from './seo';

/**
 * What may be offered to search engines. The backend's sitemap feed has every address there ever was: test accounts, unfinished
 * profiles, and events that are really one customer's booking. Only what our own public pages show belongs in a search result, so
 * the directory and the events page decide. When the backend does not answer, nothing is taken out: an outage must never make a
 * good page leave search.
 */
const BASE = (process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_API_URL || 'https://backend.connekyt.com').replace(/\/+$/, '');

async function read(path: string, revalidate: number): Promise<{ status: number; body: Record<string, unknown> | null } | null> {
  try {
    const res = await fetch(BASE + path, { headers: { Accept: 'application/json' }, next: { revalidate }, signal: AbortSignal.timeout(6000) });
    return { status: res.status, body: (await res.json().catch(() => null)) as Record<string, unknown> | null };
  } catch { return null; }
}

/** The ids on every page of a public list, or null when any page is missing: half a list would hide the other half. */
async function idsOf(path: string, size: number): Promise<Set<string> | null> {
  const ids = new Set<string>();
  for (let page = 0; page < 60; page++) {
    const r = await read(`${path}page=${page}&size=${size}`, 600);
    const rows = r?.body?.action === 1 ? (r.body.data as { content?: { id: string }[] } | undefined)?.content : undefined;
    if (!Array.isArray(rows)) return null;
    rows.forEach((x) => ids.add(x.id));
    if (rows.length < size) break;
  }
  return ids.size ? ids : null;
}
export const listedEventIds = () => idsOf('/api/remote/public/events/list?', 50);
export const directoryIds = () => idsOf('/api/remote/public/photographers/cards?', 50);

/** The id behind an address; '' when the backend says there is none; null when it did not say. */
async function idOf(type: SluggableType, slug: string): Promise<string | null> {
  const r = await read(`/api/remote/public/seo/resolve?type=${type}&slug=${encodeURIComponent(slug)}`, 86_400);
  if (!r || r.status >= 500 || r.status === 429) return null;
  return typeof r.body?.id === 'string' ? r.body.id : '';
}

/** Names we give to test accounts and albums. */
export const isTestSlug = (slug: string) => /(^|-)(qa|test|demo|dummy|sample)(-|$)|delete-me/i.test(slug);

async function inTurns<T, R>(list: T[], each: (x: T) => Promise<R>, at = 10): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < list.length; i += at) out.push(...await Promise.all(list.slice(i, i + at).map(each)));
  return out;
}

async function keep(type: SluggableType, slugs: string[], allowed: Set<string> | null): Promise<string[]> {
  const real = slugs.filter((s) => !isTestSlug(s));
  if (!allowed) return real;
  const ids = await inTurns(real, (s) => idOf(type, s));
  return real.filter((_, i) => ids[i] === null || allowed.has(ids[i]!));
}

export async function onlyPublic(feed: SitemapFeed): Promise<SitemapFeed> {
  const [people, events] = await Promise.all([directoryIds(), listedEventIds()]);
  const [e, p, s] = [await keep('event', feed.events, events), await keep('photographer', feed.photographers, people), await keep('stream', feed.streams, events)];
  return { events: e, photographers: p, streams: s, galleries: feed.galleries.filter((x) => !isTestSlug(x)) };
}

/** False only when the list was read and this id is not on it. */
export async function isListedEvent(id: string): Promise<boolean> { const all = await listedEventIds(); return !all || all.has(id); }
export async function isInDirectory(id: string): Promise<boolean> { const all = await directoryIds(); return !all || all.has(id); }

/** The proper address of each of these photographers, for links that lead there without a detour. Gives up quietly. */
export async function slugsFor(ids: string[], feed: () => Promise<SitemapFeed>): Promise<Record<string, string>> {
  const find = (async () => {
    const slugs = (await feed()).photographers.filter((s) => !isTestSlug(s)), want = new Set(ids), out: Record<string, string> = {};
    (await inTurns(slugs, (s) => idOf('photographer', s), 20)).forEach((id, i) => { if (id && want.has(id)) out[id] = slugs[i]; });
    return out;
  })().catch(() => ({}));
  return Promise.race([find, new Promise<Record<string, string>>((r) => setTimeout(() => r({}), 2500))]);
}
