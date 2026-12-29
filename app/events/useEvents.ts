'use client';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { getPublicEvents, type PublicEvent } from '@/lib/APIs/public';
import type { PaginatedEvents } from '@/lib/APIs/public/get-events/route';
import { getEffectivePrices, type EffectivePrice } from '@/lib/geoPricing';
import { useLive } from '@/lib/live/liveNow';
import { ALL, fits, inOrder, kindOf, stateOf, WHENS, type When, type Wish } from './facts';

export type Tab = 'all' | 'live' | 'next' | 'past' | 'kept';
export const TABS: Tab[] = ['all', 'live', 'next', 'past', 'kept'];
const STATUS: Record<string, Tab> = { ONGOING: 'live', LIVE: 'live', PUBLISHED: 'next', UPCOMING: 'next', COMPLETED: 'past' }, BACK: Partial<Record<Tab, string>> = { live: 'ONGOING', next: 'PUBLISHED', past: 'COMPLETED' };
const KEPT = 'connekyt:savedEvents';
const readKept = (): string[] => { try { const v = JSON.parse(localStorage.getItem(KEPT) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };

/** The saved events of this device, shared by the list and the event's own page. */
export function useKept() {
  const [kept, setKept] = useState<string[]>([]);
  useEffect(() => { setKept(readKept()); }, []);
  const toggle = useCallback((id: string) => { const was = readKept(), next = was.includes(id) ? was.filter((x) => x !== id) : [...was, id]; try { localStorage.setItem(KEPT, JSON.stringify(next)); } catch { /* private mode: kept for this visit */ } setKept(next); }, []);
  return { kept, toggle };
}

/**
 * The events and what somebody is looking for. Everything that is public is loaded, so a search, a tab and a count answer at once and always
 * agree; the state of an event comes from one place (facts.ts). The live source refreshes the list every 25 seconds, so an event that
 * begins while somebody reads goes on the screen by itself. What was chosen stands in the address, so it can be shared.
 */
export function useEvents(initial: PaginatedEvents | null) {
  const live = useLive();
  const [all, setAll] = useState<PublicEvent[] | null>(initial?.content ?? null), [failed, setFailed] = useState(false);
  const [wish, setWish] = useState<Wish>(ALL), [tab, setTab] = useState<Tab>('all'), [geo, setGeo] = useState<Record<string, EffectivePrice>>({}), { kept, toggle } = useKept();

  const load = useCallback(async () => {
    setFailed(false);
    const got: PublicEvent[] = [];
    for (let p = 0, pages = 1; p < Math.min(pages, 6); p++) {
      const r = await getPublicEvents({ page: p, size: 100, sortColumn: 'eventDate', sortDirection: 'desc' }).catch(() => null);
      if (!r?.success || !r.data) { if (!got.length) { setFailed(true); return; } break; }
      got.push(...r.data.content); pages = r.data.totalPages || 1;
    }
    setAll(got);
  }, []);
  useEffect(() => { if (!initial || initial.totalElements > initial.content.length) void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // The live source answers for the first hundred: what it knows better replaces what we have, what is new comes in.
  useEffect(() => {
    if (!live.events) return;
    setAll((was) => { const fresh = new Map(live.events!.map((e) => [e.id, e])); return [...live.events!, ...(live.events!.length < 100 ? [] : (was ?? []).filter((e) => !fresh.has(e.id)))]; });
    setFailed(false);
  }, [live.events]);

  // Links with ?status, ?category, ?location, ?date and ?search lead straight to what they name, and what is chosen here is written back.
  const asked = useSearchParams().toString();
  useEffect(() => {
    const q = new URLSearchParams(asked), d = q.get('date') as When;
    setTab(STATUS[(q.get('status') ?? '').toUpperCase()] ?? 'all');
    setWish({ text: q.get('search') ?? '', kind: q.get('category') ?? '', place: q.get('location') ?? '', when: WHENS.includes(d) ? d : 'all' });
  }, [asked]);
  const write = (w: Wish, t: Tab) => {
    const q = new URLSearchParams(window.location.search);
    for (const [k, v] of [['search', w.text], ['category', w.kind], ['location', w.place], ['date', w.when === 'all' ? '' : w.when], ['status', BACK[t] ?? '']]) if (v) q.set(k!, v); else q.delete(k!);
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${q.size ? `?${q}` : ''}`);
  };
  const change = (p: Partial<Wish>) => { const w = { ...wish, ...p }; setWish(w); write(w, tab); };
  const show = (t: Tab) => { setTab(t); write(wish, t); };
  const clear = () => { setWish(ALL); setTab('all'); write(ALL, 'all'); };

  const ordered = useMemo(() => inOrder(all ?? []), [all]);
  const found = useMemo(() => ordered.filter((e) => fits(e, wish)), [ordered, wish]);
  const by = useMemo(() => {
    const is = (s: string) => found.filter((e) => stateOf(e) === s);
    return { live: is('LIVE'), next: is('UPCOMING'), past: [...is('ENDED'), ...is('CANCELLED')], kept: found.filter((e) => kept.includes(e.id)), all: found } as Record<Tab, PublicEvent[]>;
  }, [found, kept]);
  const kinds = useMemo(() => [...new Set(ordered.map(kindOf).filter(Boolean))].sort(), [ordered]);
  const places = useMemo(() => [...new Set(ordered.map((e) => { const p = (e.location ?? '').split(',').map((x) => x.trim()).filter((x) => x && !/\d/.test(x)); return p.length > 2 ? p[p.length - 2] : p.length === 1 ? p[0] : ''; }).filter(Boolean))].sort(), [ordered]);

  // Prices for the visitor's own country, for what is on the page.
  const ids = ordered.slice(0, 60).map((e) => e.id).join();
  useEffect(() => { if (ids) getEffectivePrices(ids.split(',')).then((m) => setGeo((was) => ({ ...was, ...m }))).catch(() => {}); }, [ids]);

  return { ready: all !== null, failed: failed && !all, retry: load, ordered, by, tab, show, wish, change, clear, asked: !!(wish.text.trim() || wish.kind || wish.place || wish.when !== 'all'), kinds, places, geo, kept, toggle, viewers: live.viewers };
}
