'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fromCard, getPhotographerFilterOptions, getPhotographers, type CardPage, type GetPhotographersRequest, type Photographer, type PhotographerFilterOptions } from '@/lib/APIs/public/get-photographers/route';

export type Order = 'newest' | 'most_jobs' | 'top_rated' | 'price_asc' | 'price_desc';
export type Budget = 'all' | 'budget' | 'moderate' | 'premium' | 'luxury';
/** Everything somebody can ask for. It lives in the address, so a search can be sent to a friend and Back works. */
export interface Ask { category: string; city: string; on: string; budget: Budget; rating: string; q: string; sort: Order; view: 'grid' | 'map' }
export const NOTHING: Ask = { category: '', city: '', on: '', budget: 'all', rating: '', q: '', sort: 'newest', view: 'grid' };
export const SIZE = 12;

const SORTS: Record<Order, GetPhotographersRequest['sort']> = { top_rated: 'rating', most_jobs: 'jobs', price_asc: 'price', price_desc: 'price_desc', newest: 'newest' };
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
  a.sort = (get('sort', (v) => v in SORTS) || 'newest') as Order;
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
export function useDirectory(initial: CardPage | null, facts: PhotographerFilterOptions | null) {
  const [ask, setAsk] = useState<Ask>(NOTHING);
  const [typed, setTyped] = useState('');
  const [people, setPeople] = useState<Photographer[]>(() => (initial?.content ?? []).map(fromCard));
  const [total, setTotal] = useState(initial?.totalElements ?? 0);
  const [pages, setPages] = useState(initial?.totalPages ?? 0);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(!initial);
  const [failed, setFailed] = useState(false);
  const [options, setOptions] = useState(facts);
  const [kept, setKept] = useState<Kept[]>([]);
  const [ready, setReady] = useState(false);
  const run = useRef(0), came = useRef(initial ? '' : null as string | null);

  useEffect(() => {
    const first = readAsk(window.location.search);
    // The server answered for the kind of event in the address and for nothing else.
    if (came.current !== null) came.current = keyOf({ ...NOTHING, category: first.category });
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
  const fetchPage = useCallback(async (n: number) => {
    const mine = ++run.current;
    setBusy(true); setFailed(false);
    const r = await getPhotographers({
      page: n, size: SIZE, sort: SORTS[ask.sort], minRating: ask.rating ? Number(ask.rating) : undefined, ...(ask.budget === 'all' ? {} : BUDGETS[ask.budget]),
      category: ask.category || undefined, location: ask.city || undefined, search: ask.q || undefined, availableOn: ask.on || undefined,
    }).catch(() => null);
    if (mine !== run.current) return;
    setBusy(false);
    if (!r?.success || !r.data) { setFailed(true); return; }
    const { content, totalElements, totalPages } = r.data;
    setPeople((was) => (n === 0 ? content : [...was, ...content.filter((c) => !was.some((w) => w.id === c.id))]));
    setTotal(totalElements); setPages(totalPages); setPage(n);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    if (!ready) return;
    if (came.current === key) { came.current = null; return; } // it came with the page
    came.current = null;
    void fetchPage(0);
  }, [key, ready, fetchPage]);

  const keep = useCallback((k: Kept) => setKept((was) => {
    const next = was.some((x) => x.id === k.id) ? was.filter((x) => x.id !== k.id) : [k, ...was];
    try { localStorage.setItem(KEPT, JSON.stringify(next.slice(0, 100))); } catch { /* private mode: kept for this visit */ }
    return next;
  }), []);
  const count = useMemo(() => (['category', 'city', 'on', 'budget', 'rating', 'q'] as const).filter((k) => ask[k] !== NOTHING[k]).length, [ask]);
  const clear = useCallback(() => { setTyped(''); change({ ...NOTHING, view: ask.view }); }, [change, ask.view]);

  return { ask, change, clear, count, typed, setTyped, people, total, busy, failed, options, more: page + 1 < pages, next: () => void fetchPage(page + 1), again: () => void fetchPage(0), kept, keep };
}
/** What makes a different list. The view does not. */
const keyOf = (a: Ask) => writeAsk({ ...a, view: 'grid' });
export type Book = ReturnType<typeof useDirectory>;
