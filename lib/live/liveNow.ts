'use client';
import { useSyncExternalStore } from 'react';
import { apiClient } from '@/lib/api/client';
import { getPublicEvents, type PublicEvent } from '@/lib/APIs/public/get-events/route';
import { eventStartMs, getEventStatus } from '@/lib/events/eventStatus';

/**
 * What is live right now, read once for the whole page. The navbar, the hero, the map and the tab icon all look here, so they can never
 * disagree. It asks the public event list, which never holds a private event, every 25 seconds while the page is in view, and right away
 * when the visitor comes back to the tab.
 */
export type Phase = 'none' | 'soon' | 'live' | 'ended';
export interface LiveItem { id: string; title: string; cover: string | null; location: string | null; startsAt: number | null;
  /** The middle of the main face in the cover, 0 to 1, when it is known. */
  face?: [number, number] }
export interface LiveState {
  phase: Phase;
  items: LiveItem[];
  /** People watching each live event now, as the server counts them. Missing until it has answered. */
  viewers: Record<string, number>;
  /** Which of several live events is being shown. */
  pick: number;
  /** The visitor made the alert small. */
  small: boolean;
  /** The public events behind all this, or null before the first answer. */
  events: PublicEvent[] | null;
}

const EVERY = 25_000;
const SOON = 60 * 60_000;
/** How long "the stream has ended" stays for somebody who saw it live. */
const GOODBYE = 10 * 60_000;

const item = (e: PublicEvent): LiveItem => ({ id: e.id, title: e.title, cover: e.eventPhoto || null, location: e.location || null, startsAt: e.startTime ? eventStartMs(e) : null });

/** What the page should show for these events, given what this visitor has already seen live. */
export function readLive(events: PublicEvent[], now: number, seen: Map<string, { item: LiveItem; at: number }>): { phase: Phase; items: LiveItem[] } {
  const open = events.filter((e) => String(e.eventVisibility ?? 'PUBLIC').toUpperCase() !== 'PRIVATE');
  const live = open.filter((e) => getEventStatus(e, now) === 'LIVE').map(item);
  live.forEach((l) => seen.set(l.id, { item: l, at: now }));
  if (live.length) return { phase: 'live', items: live };
  // "Soon" needs a real start time: an event with only a date would be soon all day long.
  const soon = open.filter((e) => getEventStatus(e, now) === 'UPCOMING' && e.hasLiveStream && e.startTime).map(item)
    .filter((e) => e.startsAt != null && e.startsAt - now < SOON && now - e.startsAt < SOON / 2)
    .sort((a, b) => a.startsAt! - b.startsAt!);
  if (soon.length) return { phase: 'soon', items: soon };
  const ended = [...seen.values()].filter((s) => now - s.at < GOODBYE).map((s) => s.item);
  return ended.length ? { phase: 'ended', items: ended } : { phase: 'none', items: [] };
}

const EMPTY: LiveState = { phase: 'none', items: [], viewers: {}, pick: 0, small: false, events: null };
let state = EMPTY;
let held = false;
let lastGood = 0;
let timer = 0;
const seen = new Map<string, { item: LiveItem; at: number }>();
const listeners = new Set<() => void>();
const set = (next: Partial<LiveState>) => { state = { ...state, ...next }; listeners.forEach((l) => l()); };
const sizeKey = (items: LiveItem[]) => `ck_live_small:${items.map((i) => i.id).sort().join()}`;
const remembered = (items: LiveItem[]) => { try { return sessionStorage.getItem(sizeKey(items)) === '1'; } catch { return false; } };

async function ask() {
  if (held || document.hidden) return;
  const res = await getPublicEvents({ size: 100 }).catch(() => null);
  if (held) return;
  const now = Date.now();
  if (!res?.success || !res.data) {
    // Without an answer for a minute we no longer know that it is live, so we stop saying so.
    if (state.phase === 'live' && now - lastGood > 55_000) set({ phase: 'none', items: [], viewers: {} });
    return;
  }
  lastGood = now;
  const events = res.data.content;
  const next = readLive(events, now, seen);
  const same = next.items.map((i) => i.id).join() === state.items.map((i) => i.id).join();
  set({ ...next, events, pick: same ? state.pick : 0, small: same ? state.small : remembered(next.items) });
  if (next.phase !== 'live') return;
  for (const l of next.items) {
    const n = await apiClient.get<{ viewerCount?: number }>(`/api/remote/public/events/${l.id}/viewers`, { skipAuth: true, retries: 0 }).catch(() => null);
    const count = n?.success ? n.data?.viewerCount : undefined;
    if (!held && typeof count === 'number') set({ viewers: { ...state.viewers, [l.id]: count } });
  }
}
const back = () => { if (!document.hidden) void ask(); };

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (listeners.size === 1) {
    // The first question waits until the page has painted.
    timer = window.setTimeout(function run() { void ask(); timer = window.setTimeout(run, EVERY); }, state.events ? EVERY : 1500);
    document.addEventListener('visibilitychange', back);
  }
  return () => {
    listeners.delete(cb);
    if (!listeners.size) { window.clearTimeout(timer); document.removeEventListener('visibilitychange', back); }
  };
}

export const useLive = () => useSyncExternalStore(subscribe, () => state, () => EMPTY);
export const pickLive = (pick: number) => { if (state.items.length) set({ pick: (pick + state.items.length) % state.items.length }); };
export const sizeLive = (small: boolean) => {
  try { sessionStorage.setItem(sizeKey(state.items), small ? '1' : '0'); } catch { /* private mode: it is remembered until the page closes */ }
  set({ small });
};
export const askNow = () => { if (!state.events) void ask(); };
/** For the preview page only: shows a made-up state and stops asking the server. Nothing on the public site calls this. */
export const holdLive = (next: Partial<LiveState> | null) => { held = !!next; if (next) set({ ...EMPTY, events: state.events, ...next }); else set(EMPTY); };
export const watchHref = (id: string) => `/user/events/view-event?id=${encodeURIComponent(id)}`;
