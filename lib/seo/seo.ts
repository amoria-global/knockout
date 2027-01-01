/**
 * Server-side SEO helpers.
 *
 * generateMetadata / sitemap run on the server (or at build) where the
 * browser-only apiClient (localStorage, window) can't run - so we fetch the
 * public backend directly with plain fetch + `no-store` so every crawl gets
 * the current title/description (nothing stale to "propagate").
 */

import type { CardPage, PhotographerFilterOptions } from '@/lib/APIs/public/get-photographers/route';
import { publicDescription } from '@/lib/events/publicDescription';
import type { PaginatedEvents } from '@/lib/APIs/public/get-events/route';

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://connekyt.com').replace(/\/+$/, '');
export const SITE_NAME = 'Connekyt';
/** Must match the page size of the photographers page. */
export const FIRST_PHOTOGRAPHERS = 12;

const BACKEND_BASE = (
  process.env.BACKEND_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'https://backend.connekyt.com/'
).replace(/\/+$/, '') + '/';

function backendUrl(path: string): string {
  return new URL(path.replace(/^\/+/, ''), BACKEND_BASE).toString();
}

/** Trim to a clean meta-description length on a word boundary. */
export function clamp(text: string | null | undefined, max = 160): string {
  const t = (text || '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  return t.slice(0, max - 1).replace(/\s+\S*$/, '').trim() + '…';
}

/** Absolute, crawlable URL for an OG/Twitter image (backend already returns
 *  full URLs, but be defensive about relative paths). */
export function absUrl(u: string | null | undefined): string | undefined {
  if (!u) return undefined;
  if (/^https?:\/\//i.test(u)) return u;
  try { return backendUrl(u); } catch { return undefined; }
}

/** {@code keep}: seconds an answer may be used again. Without it the page that asks is built anew for every visitor. */
async function getJson(path: string, keep?: number): Promise<unknown | null> {
  try {
    const res = await fetch(backendUrl(path), {
      headers: { Accept: 'application/json' },
      ...(keep ? { next: { revalidate: keep } } : { cache: 'no-store' as const }),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/** One backend answer kept for a minute and given up on after 3 seconds, so a slow backend never holds a page back. */
async function getFresh<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(backendUrl(path), { headers: { Accept: 'application/json' }, next: { revalidate: 60 }, signal: AbortSignal.timeout(3000) });
    const j = res.ok ? ((await res.json()) as { action?: number; data?: T }) : null;
    return j && j.action === 1 && j.data ? j.data : null;
  } catch {
    return null;
  }
}

/** The first page of the photographer directory as the browser would ask for it, or null, and then the browser asks. */
export function fetchFirstPhotographers(category?: string): Promise<CardPage | null> {
  return getFresh<CardPage>(`/api/remote/public/photographers/cards?page=0&size=${FIRST_PHOTOGRAPHERS}&sort=newest${category ? `&category=${encodeURIComponent(category)}` : ''}`);
}

export function fetchFirstEvents(): Promise<PaginatedEvents | null> {
  return getFresh<PaginatedEvents>('/api/remote/public/events/list?page=0&size=12&sortColumn=eventDate&sortDirection=asc');
}

/** How many photographers there are, where, and for what. Real counts, or null when the backend does not answer. */
export function fetchDirectoryFacts(): Promise<PhotographerFilterOptions | null> {
  return getFresh<PhotographerFilterOptions>('/api/remote/public/photographers/cards/options');
}

/** Backend public endpoints wrap the payload as `{ data: … }` (sometimes
 *  with extra root fields) or return it at the root - unwrap both. */
function unwrap<T = Record<string, unknown>>(j: unknown): T | null {
  if (j == null || typeof j !== 'object') return null;
  const o = j as Record<string, unknown>;
  // The backend answers a failure with HTTP 200 and action 0. Without this line that answer itself was taken for the event or the person.
  if (o.action === 0) return null;
  if (o.data != null && typeof o.data === 'object') return o.data as T;
  return o as T;
}

export interface SeoEvent {
  id: string;
  title?: string;
  description?: string;
  eventDate?: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  eventPhoto?: string;
  eventStatus?: string;
  eventVisibility?: string | null;
  streamStatus?: string | null;
  hasLiveStream?: boolean | null;
  allowWishInvites?: boolean;
  eventTags?: string | null;
  eventCategory?: { name?: string | null } | null;
  updatedAt?: string;
}

export interface SeoPhotographer {
  id: string;
  firstName?: string;
  lastName?: string;
  preferredUsername?: string | null;
  about?: string | null;
  professionalPhilosophy?: string | null;
  profilePicture?: string | null;
  coverPicture?: string | null;
  address?: string | null;
  /** The town or area a photographer works in. The address text is no longer public, so SEO data uses this. */
  city?: string | null;
  updatedAt?: string;
}

export async function fetchEventForSeo(id: string): Promise<SeoEvent | null> {
  return unwrap<SeoEvent>(await getJson(`/api/remote/public/events/${encodeURIComponent(id)}`));
}

export async function fetchPhotographerForSeo(id: string): Promise<SeoPhotographer | null> {
  return unwrap<SeoPhotographer>(await getJson(`/api/remote/public/photographers/${encodeURIComponent(id)}`));
}

/**
 * Why a photographer page has nothing to show, when the backend says so plainly: `pending` (profile awaiting
 * approval, HTTP 403 with code PROFILE_PENDING) or `missing` (404). Anything else, a timeout or a 5xx, returns null so
 * a passing outage is never mistaken for a page that should drop out of search. Call it only after
 * `fetchPhotographerForSeo` came back empty.
 */
export async function photographerUnavailableReason(id: string): Promise<'pending' | 'missing' | null> {
  try {
    const res = await fetch(backendUrl(`/api/remote/public/photographers/${encodeURIComponent(id)}`), {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (res.status === 404) return 'missing';
    if (res.status === 403) {
      const j = (await res.json().catch(() => null)) as { errorCode?: string; code?: string } | null;
      return j && (j.errorCode === 'PROFILE_PENDING' || j.code === 'PROFILE_PENDING') ? 'pending' : null;
    }
    return null;
  } catch {
    return null;
  }
}

/** True only when the backend says plainly that this event is not open to visitors. An outage answers false, so a good page never leaves search by accident. */
export async function eventIsClosed(id: string): Promise<boolean> {
  try {
    const res = await fetch(backendUrl(`/api/remote/public/events/${encodeURIComponent(id)}`), { headers: { Accept: 'application/json' }, cache: 'no-store' });
    return res.status === 404 || res.status === 403;
  } catch {
    return false;
  }
}

function listOf(j: unknown): Record<string, unknown>[] {
  const root = unwrap<Record<string, unknown>>(j) as Record<string, unknown> | null;
  if (!root) return [];
  const c = root.content ?? root.events ?? root.photographers ?? root;
  return Array.isArray(c) ? (c as Record<string, unknown>[]) : [];
}

export async function fetchEventsForSitemap(): Promise<SeoEvent[]> {
  return listOf(await getJson('/api/remote/public/events/list?page=0&size=300')) as unknown as SeoEvent[];
}

export async function fetchPhotographersForSitemap(): Promise<SeoPhotographer[]> {
  const all: SeoPhotographer[] = [];
  for (let page = 0; page < 100; page++) {
    const rows = listOf(await getJson(`/api/remote/public/photographers/cards?page=${page}&size=50`));
    all.push(...(rows as unknown as SeoPhotographer[]));
    if (rows.length < 50) break;
  }
  return all;
}

// ─── Slug system (V267+) ───────────────────────────────────────────────────
// New canonical URLs are slug-based. Legacy ?id= URLs still work via
// middleware.ts which 301s them to /slug. Pages SSR through these helpers:

export interface SlugResolution {
  id: string;
  slug: string;
  /** Non-null when the inbound slug is historical; caller should 301 here. */
  redirect: string | null;
  type: string;
  title?: string | null;
  description?: string | null;
  /**
   * The slug belongs to a photographer whose profile is not approved. The backend sends nothing else about them, so
   * `id` is empty and the page must show "Profile pending" (noindex) without fetching anything.
   */
  pending?: boolean;
}

export type SluggableType = 'event' | 'photographer' | 'stream' | 'gallery';

/**
 * Translate a slug to {id, current-slug}. Used by every slug-based page's
 * SSR loader. Returns null if the slug doesn't resolve at all (page should
 * 404). When .redirect is set the slug is historical - caller should
 * server-redirect to the canonical URL to consolidate SEO signal.
 */
export async function resolveSlug(type: SluggableType, slug: string): Promise<SlugResolution | null> {
  const r = await getJson(`/api/remote/public/seo/resolve?type=${encodeURIComponent(type)}&slug=${encodeURIComponent(slug)}`);
  if (!r || typeof r !== 'object') return null;
  const o = r as Record<string, unknown>;
  if (o.status === 'PROFILE_PENDING') {
    return { id: '', slug, redirect: null, type, title: null, description: null, pending: true };
  }
  if (typeof o.id !== 'string' || typeof o.slug !== 'string') return null;
  return {
    id: o.id,
    slug: o.slug,
    redirect: (o.redirect as string | null | undefined) ?? null,
    type: (o.type as string) || type,
    title: (o.title as string | null | undefined) ?? null,
    description: (o.description as string | null | undefined) ?? null,
  };
}

export interface SeoStream {
  id: string;
  eventTitle?: string;
  eventDate?: string;
  eventTime?: string;
  eventPhoto?: string;
  streamStatus?: string;
  slug?: string;
  updatedAt?: string;
}

export interface SeoGallery {
  id: string;
  title?: string;
  description?: string | null;
  coverImage?: string | null;
  slug?: string;
  updatedAt?: string;
}

export async function fetchStreamForSeo(id: string): Promise<SeoStream | null> {
  return unwrap<SeoStream>(await getJson(`/api/remote/public/events/${encodeURIComponent(id)}/stream`))
      ?? unwrap<SeoStream>(await getJson(`/api/remote/public/streams/${encodeURIComponent(id)}`));
}

export async function fetchGalleryForSeo(slug: string): Promise<SeoGallery | null> {
  return unwrap<SeoGallery>(await getJson(`/api/public/content/album-by-slug/${encodeURIComponent(slug)}`));
}

export interface SitemapFeed {
  events: string[];
  photographers: string[];
  streams: string[];
  galleries: string[];
}

/**
 * One-shot sitemap data feed - returns every indexable slug grouped by type. Kept for ten minutes: the home page asks for it too, and a
 * request that is never kept turned that page from a ready file into one built for each visitor.
 */
export async function fetchSitemapFeed(): Promise<SitemapFeed> {
  const r = await getJson('/api/remote/public/seo/sitemap/data', 600);
  const o = (r ?? {}) as Record<string, unknown>;
  const arr = (k: string): string[] => Array.isArray(o[k]) ? (o[k] as unknown[]).filter(x => typeof x === 'string') as string[] : [];
  return { events: arr('events'), photographers: arr('photographers'), streams: arr('streams'), galleries: arr('galleries') };
}

// ─── URL builders ──────────────────────────────────────────────────────────
// Centralised so a future re-org changes one place. All paths are slug-based.

export function eventUrl(slug: string): string {
  return `${SITE_URL}/user/events/${encodeURIComponent(slug)}`;
}
export function livestreamUrl(slug: string): string {
  return `${SITE_URL}/user/events/livestream/${encodeURIComponent(slug)}`;
}
/**
 * Path-based watch URL. The viewerId is what the backend calls a "watch
 * id" - one UUID that resolves to {event, paid-access, device, name,
 * timestamps} via /api/remote/public/anonymous-viewer/{eventId}/access-status.
 * Carrying it in the path (not a query string) keeps it as part of the
 * canonical SEO URL and survives copy-paste / share-link flows.
 */
export function livestreamWatchUrl(slug: string, viewerId: string): string {
  return `${SITE_URL}/user/events/livestream/${encodeURIComponent(slug)}/${encodeURIComponent(viewerId)}`;
}
export function photographerUrl(slug: string): string {
  return `${SITE_URL}/photographers/${encodeURIComponent(slug)}`;
}
export function galleryUrl(slug: string): string {
  return `${SITE_URL}/user/browse-photos/${encodeURIComponent(slug)}`;
}

export function photographerDisplayName(p: SeoPhotographer): string {
  const u = (p.preferredUsername || '').trim();
  if (u) return u;
  const full = `${p.firstName || ''} ${p.lastName || ''}`.trim();
  return full || 'Photographer';
}

/**
 * Status-aware event title prefix:
 *   live now              → "Watch Live - <name>"
 *   livestream, upcoming  → "Reserve Spot for Livestreaming - <name>"
 *   completed / ended     → "<name>"  (just the name)
 *   regular, upcoming     → "Book - <name>"
 * The "| Connekyt" suffix comes from the root metadata title template.
 */
export function eventSeoTitle(ev: SeoEvent): string {
  const name = (ev.title || 'Event').trim();
  const status = (ev.eventStatus || '').toUpperCase();
  const stream = (ev.streamStatus || '').toLowerCase();
  const liveStreaming = ['live', 'started', 'streaming'].includes(stream);
  const hasStream = ev.hasLiveStream === true || liveStreaming || stream === 'ended';

  const isLiveNow = status === 'ONGOING' && stream !== 'ended' && (ev.hasLiveStream === true || liveStreaming);
  if (isLiveNow) return `Watch Live - ${name}`;
  if (status === 'COMPLETED' || stream === 'ended') return name;
  if (hasStream) return `Reserve Spot for Livestreaming - ${name}`;
  return `Book - ${name}`;
}

export function eventSeoDescription(ev: SeoEvent): string {
  // A booking keeps its working notes in the description. Those are for the photographer, not for a search result.
  const own = publicDescription(ev.description);
  if (own) return clamp(own);
  const bits = [
    ev.title,
    ev.eventDate ? `on ${ev.eventDate}` : '',
    ev.location ? `at ${ev.location}` : '',
  ].filter(Boolean).join(' ');
  return clamp(`${bits}. Book or watch live on ${SITE_NAME}.`);
}

/**
 * Metadata for a static (non-entity) page. Every page needs its own canonical, title and description: without one it
 * inherits the site defaults and search engines read it as a duplicate of the homepage. `path` is the canonical path.
 * Pass `index: false` for account and tool pages that should stay out of search.
 */
/** The default share card (app/opengraph-image.png). A page that sets its own openGraph must name it, since the file convention is not merged in. */
const DEFAULT_SHARE_IMAGE = `${SITE_URL}/opengraph-image`;

export function staticPageMetadata(opts: {
  title: string;
  description: string;
  path: string;
  index?: boolean;
}): import('next').Metadata {
  const { title, description, path, index = true } = opts;
  const fullTitle = `${title} | ${SITE_NAME}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', siteName: SITE_NAME, title: fullTitle, description, url: `${SITE_URL}${path}`, images: [{ url: DEFAULT_SHARE_IMAGE, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title: fullTitle, description, images: [DEFAULT_SHARE_IMAGE] },
    ...(index ? {} : { robots: { index: false, follow: false } }),
  };
}
