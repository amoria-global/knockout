'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fromCard, getPhotographerFilterOptions, getPhotographers, type CardPage, type PhotographerCard, type GetPhotographersRequest, type Photographer, type PhotographerFilterOptions } from '@/lib/APIs/public/get-photographers/route';
import { inTurn } from './turn';

export type Order = 'turn' | 'newest' | 'most_jobs' | 'top_rated' | 'price_asc' | 'price_desc';
export type Budget = 'all' | 'budget' | 'moderate' | 'premium' | 'luxury';
/** Everything somebody can ask for. It lives in the address, so a search can be sent to a friend and Back works. */
export interface Ask { category: string; city: string; on: string; budget: Budget; rating: string; q: string; sort: Order; view: 'grid' | 'map' }
export const NOTHING: Ask = { category: '', city: '', on: '', budget: 'all', rating: '', q: '', sort: 'turn', view: 'grid' };
/** The server gives 50 at a time; four times that is everybody for a good while. */
const SIZE = 50, PAGES = 4;
/** How many stand in the list at first, how many join as somebody scrolls, and how many come before the button asks. */
export const FIRST = 12, STEP = 12, FREELY = 60;

const SORTS: Record<Order, GetPhotographersRequest['sort']> = { turn: undefined, top_rated: 'rating', most_jobs: 'jobs', price_asc: 'price', price_desc: 'price_desc', newest: 'newest' };
export const BUDGETS: Record<Exclude<Budget, 'all'>, Pick<GetPhotographersRequest, 'minPrice' | 'maxPrice' | 'priceCurrency'>> = {
  budget: { maxPrice: 50000, priceCurrency: 'RWF' }, moderate: { minPrice: 50000, maxPrice: 150000, priceCurrency: 'RWF' },
  premium: { minPrice: 150000, maxPrice: 300000, priceCurrency: 'RWF' }, luxury: { minPrice: 300000, priceCurrency: 'RWF' },
};

export function readAsk(search: string): Ask {
  const p = new URLSearchParams(search), a = { ...NOTHING };
  const get = (k: string, ok: (v: string) => boolean = () => true) => { const v = p.get(k)?.trim() ?? ''; return v && v !== 'all' && ok(v) ? v : ''; };
  a.category = get('category').toLowerCase();
  a.city = get('city');
  a.on = get('on', (v) => /^\d{4}-\d\d-\d\d$/.test(v));
  a.budget = (get('budget', (v) => v in BUDGETS) || 'all') as Budget;
  a.rating = get('rating', (v) => /^[1-5]$/.test(v));
  a.q = get('q');
  a.sort = (get('sort', (v) => v in SORTS) || 'turn') as Order;
  a.view = get('view') === 'map' ? 'map' : 'grid';
  return a;
}
export function writeAsk(a: Ask): string {
  const p = new URLSearchParams();
  (Object.keys(NOTHING) as (keyof Ask)[]).forEach((k) => { if (a[k] !== NOTHING[k]) p.set(k, a[k]); });
  const s = p.toString();
  return s ? `?${s}` : '';
}

/** A photographer somebody kept, with what it takes to show the card again. */
export interface Kept { id: string; name: string; face: string | null; city: string; kinds: string[]; href: string }
const KEPT = 'connekyt:photographers:saved:v1';

/** The directory: what was asked, who answers to it, and who was saved. Filters and order are applied by the server to everybody. */
export function useDirectory(all: PhotographerCard[], day: number, initial: CardPage | null, facts: PhotographerFilterOptions | null) {
  const everyone = useMemo(() => all.map(fromCard), [all]);
  const [ask, setAsk] = useState<Ask>(NOTHING);
  const [typed, setTyped] = useState('');
  const [people, setPeople] = useState<Photographer[]>(() => (initial ? initial.content.map(fromCard) : everyone));
  const [total, setTotal] = useState(initial?.totalElements ?? all.length);
  const [shown, setShown] = useState(FIRST);
  const [busy, setBusy] = useState(!initial && !all.length);
  const [failed, setFailed] = useState(false);
  const [options, setOptions] = useState(facts);
  const [kept, setKept] = useState<Kept[]>([]);
  const [ready, setReady] = useState(false);
  const run = useRef(0);

  useEffect(() => {
    const first = readAsk(window.location.search);
    setAsk(first);
    setTyped(first.q);
    try { const v = JSON.parse(localStorage.getItem(KEPT) || '[]'); if (Array.isArray(v)) setKept(v.filter((x) => x?.id)); } catch { /* private mode */ }
    setReady(true);
    const back = () => { const a = readAsk(window.location.search); setAsk(a); setTyped(a.q); };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);
  useEffect(() => { if (!options) void getPhotographerFilterOptions().then((r) => r.data && setOptions(r.data)).catch(() => {}); }, [options]);

  const now = useRef(ask);
  useEffect(() => { now.current = ask; }, [ask]);
  const change = useCallback((p: Partial<Ask>) => {
    const next = { ...now.current, ...p };
    // Typing a name replaces the address; every other choice is a step Back can undo.
    if (writeAsk(next) !== writeAsk(now.current)) window.history[Object.keys(p).join() === 'q' ? 'replaceState' : 'pushState'](window.history.state, '', `${window.location.pathname}${writeAsk(next)}`);
    now.current = next;
    setAsk(next);
  }, []);
  useEffect(() => { const h = setTimeout(() => { if (ready && typed.trim() !== ask.q) change({ q: typed.trim() }); }, 320); return () => clearTimeout(h); }, [typed, ask.q, ready, change]);

  const key = keyOf(ask);
  const read = useCallback(async () => {
    const mine = ++run.current;
    setShown(FIRST); setFailed(false);
    // Nothing asked: everybody is here already, in the order of the day.
    if (!key && everyone.length) { setPeople(everyone); setTotal(everyone.length); setBusy(false); return; }
    setBusy(true);
    const want = (page: number) => getPhotographers({
      page, size: SIZE, sort: SORTS[ask.sort], minRating: ask.rating ? Number(ask.rating) : undefined, ...(ask.budget === 'all' ? {} : BUDGETS[ask.budget]),
      category: ask.category || undefined, location: ask.city || undefined, search: ask.q || undefined, availableOn: ask.on || undefined,
    }).catch(() => null);
    const first = await want(0);
    if (mine !== run.current) return;
    if (!first?.success || !first.data) { setBusy(false); setFailed(true); return; }
    const rest = await Promise.all(Array.from({ length: Math.min(PAGES, first.data.totalPages) - 1 }, (_, i) => want(i + 1)));
    if (mine !== run.current) return;
    const found = [first, ...rest].flatMap((r) => r?.data?.content ?? []), once = found.filter((p, i) => found.findIndex((x) => x.id === p.id) === i);
    setPeople(ask.sort === 'turn' ? inTurn(once, day) : once);
    setTotal(first.data.totalElements);
    setBusy(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, everyone, day]);
  useEffect(() => { if (ready) void read(); }, [ready, read]);

  const keep = useCallback((k: Kept) => setKept((was) => {
    const next = was.some((x) => x.id === k.id) ? was.filter((x) => x.id !== k.id) : [k, ...was];
    try { localStorage.setItem(KEPT, JSON.stringify(next.slice(0, 100))); } catch { /* private mode: kept for this visit */ }
    return next;
  }), []);
  const count = useMemo(() => (['category', 'city', 'on', 'budget', 'rating', 'q'] as const).filter((k) => ask[k] !== NOTHING[k]).length, [ask]);
  const clear = useCallback(() => { setTyped(''); change({ ...NOTHING, view: ask.view }); }, [change, ask.view]);

  return { ask, change, clear, count, typed, setTyped, people: people.slice(0, shown), total, busy, failed, options, left: Math.max(0, people.length - shown), next: () => setShown((n) => (n < FREELY ? Math.min(FREELY, n + STEP) : people.length)), again: () => void read(), kept, keep, quiet: !key };
}
/** What makes a different list. The view does not. */
const keyOf = (a: Ask) => writeAsk({ ...a, view: 'grid' });
export type Book = ReturnType<typeof useDirectory>;
