"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { useTranslations } from "next-intl";
import type { MultiAlbumPurchaseItem } from "@/lib/APIs/payments/xentripay";
import {
  fetchFacets, fetchFeed, fetchItem, fetchQuote, money, recoverByEmail, unlockByCode,
  type ExploreItem, type Facets, type FeedQuery, type Quote, type Unlocked,
} from "./exploreApi";
import { cardTitles, normalizeItem } from "./exploreTitles";

export const CURRENCIES = ["USD", "EUR", "GBP", "RWF", "KES"];
const PREVIEW_CCYS = ["USD", "RWF", "EUR", "KES", "UGX", "TZS"];
const CART_KEY = "connekyt:explore:cart:v1";
const SAVES_KEY = "connekyt:explore:saves:v1";
export type CartSnap = { id: string; title: string | null; thumbnailUrl: string | null; mediaType: string; price?: number | null; cur?: string };
type T = ReturnType<typeof useTranslations>;
export type Sort = NonNullable<FeedQuery["sort"]>;

/** Everything the viewer can choose. All of it lives in the URL query, so a result can be shared and Back works. */
export interface F {
  q: string; type: "" | "PHOTO" | "VIDEO"; category: string; tag: string; sort: Sort; min: string; max: string; cur: string;
  saved: boolean;
}
export const DEFAULTS: F = { q: "", type: "", category: "", tag: "", sort: "newest", min: "", max: "", cur: "USD", saved: false };

function parseQuery(search: string): F {
  const p = new URLSearchParams(search);
  const pick = <K extends keyof F>(k: K, key: string, ok?: (v: string) => boolean): F[K] => {
    const v = p.get(key);
    return (v && (!ok || ok(v)) ? v : DEFAULTS[k]) as F[K];
  };
  return {
    q: pick("q", "q"), type: pick("type", "type", v => v === "PHOTO" || v === "VIDEO"), category: pick("category", "category"), tag: pick("tag", "tag"),
    sort: pick("sort", "sort", v => ["newest", "popular", "price_asc", "price_desc"].includes(v)), min: pick("min", "min", v => /^[\d.]+$/.test(v)),
    max: pick("max", "max", v => /^[\d.]+$/.test(v)), cur: pick("cur", "cur", v => CURRENCIES.includes(v)),
    saved: p.get("saved") === "1",
  };
}
function toQuery(f: F): string {
  const p = new URLSearchParams();
  (Object.keys(DEFAULTS) as (keyof F)[]).forEach(k => {
    const v = f[k];
    if (v === DEFAULTS[k] || v === "" || v === false) return;
    p.set(k, v === true ? "1" : String(v));
  });
  const s = p.toString();
  return s ? `?${s}` : "";
}

function readJson<V>(key: string, fallback: V): V {
  try { const raw = window.localStorage.getItem(key); return raw ? (JSON.parse(raw) as V) : fallback; } catch { return fallback; }
}
function writeJson(key: string, value: unknown) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode: the page still works */ }
}


/**
 * Everything Explore knows and does: the feed and its filters (kept in the address), the basket and the saved photos (kept in this
 * browser), the open photo, the quote and the payment, and opening a purchase again with its code or email. It draws nothing;
 * ExploreClient.tsx and its parts do. The rules about money are in docs/PAYMENTS.md.
 */
export function useExplore(t: T, { initial = null, initialFacets = null, initialItemId = null }: {
  initial?: { items: ExploreItem[]; nextCursor: string | null } | null; initialFacets?: Facets | null; initialItemId?: string | null;
}) {
  // ── filters, kept in the URL ────────────────────────────────────────
  const [f, setF] = useState<F>(DEFAULTS);
  const [qLive, setQLive] = useState("");
  const [urlReady, setUrlReady] = useState(false);
  const fRef = useRef(f);
  fRef.current = f;
  const basePath = useRef("/explore");
  const patch = useCallback((p: Partial<F>) => setF(prev => ({ ...prev, ...p })), []);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [draft, setDraft] = useState<F>(DEFAULTS);

  // ── feed ────────────────────────────────────────────────────────────
  const [items, setItems] = useState<ExploreItem[]>(() => (initial?.items ?? []).map(normalizeItem));
  const [cursor, setCursor] = useState<string | null>(initial?.nextCursor ?? null);
  const [loading, setLoading] = useState(!initial);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState(initial ? !initial.nextCursor : false);
  const [facets, setFacets] = useState<Facets | null>(initialFacets);
  const skipFirst = useRef(!!initial);
  const abortRef = useRef<AbortController | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const queryKey = [f.q, f.category, f.type, f.tag, f.sort, f.min, f.max, f.cur].join("|");

  const baseQuery = useCallback((): FeedQuery => ({
    q: f.q, category: f.category, type: f.type, tag: f.tag, sort: f.sort, minPrice: f.min, maxPrice: f.max, currency: f.cur,
  }), [f.q, f.category, f.type, f.tag, f.sort, f.min, f.max, f.cur]);

  const load = useCallback(async (reset: boolean, from: string | null) => {
    abortRef.current?.abort();
    const ctl = new AbortController();
    abortRef.current = ctl;
    setLoading(true);
    setFailed(false);
    try {
      const page = await fetchFeed({ ...baseQuery(), cursor: reset ? null : from }, ctl.signal);
      setItems(prev => (reset ? page.items : [...prev, ...page.items.filter(n => !prev.some(p => p.id === n.id))]));
      setCursor(page.nextCursor);
      setDone(!page.nextCursor);
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setFailed(true);
    } finally {
      if (abortRef.current === ctl) setLoading(false);
    }
  }, [baseQuery]);

  // The search box is debounced into the filters; everything else applies at once.
  useEffect(() => { const h = setTimeout(() => { if (qLive.trim() !== fRef.current.q) patch({ q: qLive.trim() }); }, 300); return () => clearTimeout(h); }, [qLive, patch]);

  useEffect(() => {
    if (!urlReady) return;
    if (skipFirst.current) { skipFirst.current = false; return; } // the server already sent this first page
    setItems([]); setCursor(null); setDone(false); void load(true, null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey, urlReady]);
  const facetsRun = useRef(!!initialFacets);
  useEffect(() => {
    if (facetsRun.current) { facetsRun.current = false; return; }
    fetchFacets(f.cur).then(setFacets).catch(() => setFacets(null));
  }, [f.cur]);

  // ── URL <-> state ───────────────────────────────────────────────────
  const [openId, setOpenId] = useState<string | null>(null);
  const [extras, setExtras] = useState<ExploreItem[]>([]);
  const pushedViewer = useRef(false);
  useEffect(() => {
    const m = /^(.*\/explore)(?:\/([^/]+))?\/?$/.exec(window.location.pathname);
    basePath.current = m ? m[1] : "/explore";
    const parsed = parseQuery(window.location.search);
    // `?item=` is the older share link; it opens the same viewer.
    const shared = initialItemId || new URLSearchParams(window.location.search).get("item");
    if (parsed.q) setQLive(parsed.q);
    const dflt = toQuery(parsed) === "";
    if (!dflt) { skipFirst.current = false; setF(parsed); }
    if (shared) fetchItem(shared, parsed.cur).then(it => { setExtras(prev => [...prev, it]); setOpenId(it.id); }).catch(() => { /* gone: show the feed */ });
    const params = new URLSearchParams(window.location.search);
    if (params.get("recover") === "1") setOwnOpen(true);
    setUrlReady(true);
    const onPop = () => {
      setF(parseQuery(window.location.search));
      const mm = /^.*\/explore\/([^/]+)\/?$/.exec(window.location.pathname);
      setOpenId(mm && mm[1] !== "license" ? mm[1] : null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const prevQuery = useRef("");
  useEffect(() => {
    if (!urlReady) return;
    const next = toQuery(f);
    if (next === window.location.search || next === prevQuery.current) { prevQuery.current = next; return; }
    const onlyQ = toQuery({ ...f, q: "" }) === toQuery({ ...parseQuery(prevQuery.current), q: "" });
    prevQuery.current = next;
    const path = window.location.pathname;
    (onlyQ ? window.history.replaceState : window.history.pushState).call(window.history, { xp: 1 }, "", `${path}${next}`);
  }, [f, urlReady]);

  // ── cart + saves (kept in this browser) ─────────────────────────────
  const [drawer, setDrawer] = useState(false);
  const [cart, setCart] = useState<CartSnap[]>([]);
  const [saves, setSaves] = useState<string[]>([]);
  useEffect(() => { setCart(readJson<CartSnap[]>(CART_KEY, [])); setSaves(readJson<string[]>(SAVES_KEY, [])); }, []);
  const inCart = (id: string) => cart.some(c => c.id === id);
  const snapOf = (it: ExploreItem): CartSnap => ({ id: it.id, title: titles.get(it.id) || it.title, thumbnailUrl: it.thumbnailUrl, mediaType: it.mediaType, price: it.price.amount, cur: it.price.currency });
  const [toast, setToast] = useState<{ key: number; id: string; text: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = (id: string, text: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ key: Date.now(), id, text });
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  };
  const setCartTo = (next: CartSnap[]) => { setCart(next); writeJson(CART_KEY, next); };
  const removeFromCart = (id: string) => setCartTo(cart.filter(c => c.id !== id));
  // The thumbnail flies to the cart (about 450 ms); skipped when the visitor asked for less motion.
  const fly = (from: HTMLElement | null, src: string | null) => {
    if (!from || !src || typeof from.getBoundingClientRect !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const a = from.getBoundingClientRect();
    const el = document.createElement("img");
    el.src = src; el.alt = ""; el.setAttribute("aria-hidden", "true");
    Object.assign(el.style, { position: "fixed", zIndex: "9990", left: `${a.left}px`, top: `${a.top}px`, width: "56px", height: "56px", objectFit: "cover", borderRadius: "0", pointerEvents: "none", boxShadow: "0 6px 20px rgba(8,20,45,.35)" });
    document.body.appendChild(el);
    const dx = window.innerWidth - 24 - 90 - a.left, dy = window.innerHeight - 24 - 28 - a.top;
    const anim = el.animate([{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(.35)`, opacity: 0.2 }], { duration: 450, easing: "cubic-bezier(.4,0,.2,1)" });
    anim.onfinish = () => el.remove();
  };
  const toggleCart = (it: ExploreItem, from?: HTMLElement | null) => {
    if (cart.some(c => c.id === it.id)) { setCartTo(cart.filter(c => c.id !== it.id)); return; }
    setCartTo([...cart, snapOf(it)]);
    fly(from ?? null, it.thumbnailUrl);
    showToast(it.id, t("addedToCart", { title: titles.get(it.id) || it.title || (it.mediaType === "VIDEO" ? t("clip") : t("photo")) }));
  };
  const addMany = (its: ExploreItem[]) => {
    const fresh = its.filter(i => !cart.some(c => c.id === i.id));
    if (fresh.length) { setCartTo([...cart, ...fresh.map(snapOf)]); showToast("", t("addedMany", { n: fresh.length })); }
    return fresh.length;
  };
  const cartTotal = (() => {
    const cur = new Set(cart.map(c => c.cur));
    if (cart.length === 0 || cur.size !== 1 || cart.some(c => c.price == null)) return "";
    return money(cart.reduce((a, c) => a + (c.price || 0), 0), cart[0].cur || f.cur);
  })();
  const toggleSave = (id: string) => {
    setSaves(prev => { const next = prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]; writeJson(SAVES_KEY, next); return next; });
  };

  // ── saved view ──────────────────────────────────────────────────────
  const [savedItems, setSavedItems] = useState<ExploreItem[]>([]);
  const [savedBusy, setSavedBusy] = useState(false);
  useEffect(() => {
    if (!f.saved) return;
    let live = true;
    setSavedBusy(true);
    Promise.all(saves.slice(0, 60).map(id => fetchItem(id, f.cur).catch(() => null)))
      .then(rows => { if (live) setSavedItems(rows.filter((r): r is ExploreItem => !!r)); })
      .finally(() => { if (live) setSavedBusy(false); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.saved, f.cur, saves.length]);

  const [suggest, setSuggest] = useState<ExploreItem[]>([]);
  useEffect(() => {
    if (!drawer) return;
    let live = true;
    const ids = saves.filter(id => !cart.some(c => c.id === id)).slice(0, 30);
    Promise.all(ids.map(id => fetchItem(id, f.cur).catch(() => null))).then(rows => { if (live) setSuggest(rows.filter((r): r is ExploreItem => !!r)); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawer, saves.length, cart.length, f.cur]);
  const list = f.saved ? savedItems : items;
  const savedFresh = savedItems.filter(i => !cart.some(c => c.id === i.id));
  const listLoading = f.saved ? savedBusy : loading;

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || f.saved) return;
    const io = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && !loading && !done && !failed && cursor) void load(false, cursor);
    }, { rootMargin: "700px" });
    io.observe(el);
    return () => io.disconnect();
  }, [cursor, loading, done, failed, load, f.saved, list.length]);

  // ── viewer ──────────────────────────────────────────────────────────
  // Clips & highlights rail: a few vertical clip cards above the gallery, shown only on the unfiltered feed.
  const [railClips, setRailClips] = useState<ExploreItem[]>([]);
  useEffect(() => {
    let live = true;
    // After first paint: the rail is below the fold and must never compete with the feed for the first request.
    const timer = setTimeout(() => {
      fetchFeed({ type: "VIDEO", sort: "newest", currency: f.cur, size: 10 })
        .then(p => { if (live) setRailClips(p.items.map(normalizeItem).slice(0, 10)); }).catch(() => { if (live) setRailClips([]); });
    }, 1200);
    return () => { live = false; clearTimeout(timer); };
  }, [f.cur]);
  const opener = useRef<HTMLElement | null>(null);
  const openIndex = openId ? list.findIndex(i => i.id === openId) : -1;
  const openItem = openId ? (list.find(i => i.id === openId) || extras.find(i => i.id === openId) || null) : null;
  const showItem = useCallback((id: string, replace: boolean) => {
    setOpenId(id);
    const url = `${basePath.current}/${id}${window.location.search}`;
    if (replace || !pushedViewer.current && window.location.pathname.replace(/\/$/, "") !== basePath.current) window.history.replaceState({ xp: 1 }, "", url);
    else window.history.pushState({ xp: 1 }, "", url);
    pushedViewer.current = true;
  }, []);
  const step = useCallback((d: number) => { const n = list[openIndex + d]; if (n) showItem(n.id, true); }, [list, openIndex, showItem]);
  const openAny = (it: ExploreItem) => { setExtras(prev => (prev.some(p => p.id === it.id) ? prev : [...prev, it])); showItem(it.id, true); };
  const closeViewer = useCallback(() => {
    setOpenId(null);
    if (window.history.state?.xp && pushedViewer.current && window.location.pathname.replace(/\/$/, "") !== basePath.current) window.history.back();
    else window.history.replaceState({ xp: 1 }, "", `${basePath.current}${window.location.search}`);
    pushedViewer.current = false;
    opener.current?.focus();
  }, []);
  useEffect(() => {
    if (!openItem) return;
    const onKey = (e: KeyboardEvent) => {
      // A window over the viewer (the unlock code) takes the keys for itself.
      if (document.querySelector(".dg")) return;
      if (e.key === "Escape") closeViewer();
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openItem, step, closeViewer]);
  // ── cart drawer, checkout ───────────────────────────────────────────
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState(false);
  const [showPay, setShowPay] = useState(false);
  const [payItems, setPayItems] = useState<MultiAlbumPurchaseItem[]>([]);
  const [payCurrency, setPayCurrency] = useState("USD");
  const [payAmount, setPayAmount] = useState(0);
  const [refid, setRefid] = useState<string | null>(null);
  const [bought, setBought] = useState<CartSnap[]>([]);
  const [removedNote, setRemovedNote] = useState(0);

  useEffect(() => {
    if (!drawer || cart.length === 0) { setQuote(null); return; }
    let live = true;
    setQuoteBusy(true);
    fetchQuote(cart.map(c => c.id), f.cur).then(qt => {
      if (!live) return;
      setQuote(qt);
      if (qt.unavailable.length) {
        setRemovedNote(qt.unavailable.length);
        setCart(prev => { const next = prev.filter(c => !qt.unavailable.includes(c.id)); writeJson(CART_KEY, next); return next; });
      }
    }).catch(() => { if (live) setQuote(null); }).finally(() => { if (live) setQuoteBusy(false); });
    return () => { live = false; };
  }, [drawer, cart.length, f.cur]); // eslint-disable-line react-hooks/exhaustive-deps

  const startCheckout = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setEmailError(true); return; }
    setEmailError(false);
    let qt = quote;
    if (!qt) return;
    const groupCcy = new Set(qt.groups.map(g => g.currencyId));
    let single = groupCcy.size === 1 && PREVIEW_CCYS.includes([...groupCcy][0]);
    let amount: number;
    let ccy: string;
    if (single) {
      ccy = [...groupCcy][0];
      amount = qt.groups.reduce((s, g) => s + g.amount, 0);
    } else {
      if (qt.currency !== "USD") { try { qt = await fetchQuote(cart.map(c => c.id), "USD"); } catch { return; } }
      ccy = "USD";
      amount = qt.total;
      single = false;
    }
    setPayItems(qt.groups.map(g => ({ albumId: g.albumId, photoIds: g.photoIds, amount: g.amount, currencyId: g.currencyId })));
    setPayCurrency(ccy);
    setPayAmount(amount);
    setDrawer(false);
    setShowPay(true);
  };
  const onPaid = (id: string) => {
    setShowPay(false);
    setBought(cart);
    setRefid(id);
    setCart([]);
    writeJson(CART_KEY, []);
  };

  // ── "I already bought this" and recovery ────────────────────────────
  const [ownOpen, setOwnOpen] = useState(false);
  const [code, setCode] = useState("");
  const [ownBusy, setOwnBusy] = useState(false);
  const [ownError, setOwnError] = useState("");
  const [unlocked, setUnlocked] = useState<Unlocked | null>(null);
  const [recoverEmail, setRecoverEmail] = useState("");
  const [recoverSent, setRecoverSent] = useState(false);
  const submitCode = async () => {
    setOwnBusy(true); setOwnError("");
    try {
      const u = await unlockByCode(code);
      setUnlocked(u);
      // Unlocking from inside a clip viewer goes straight back to it, now playing the full clip.
      if (openId && u.items.some(i => i.id === openId && i.playUrl)) setOwnOpen(false);
    }
    catch (e) { setOwnError((e as { status?: number }).status === 429 ? t("tooMany") : t("codeInvalid")); }
    finally { setOwnBusy(false); }
  };
  const submitRecover = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recoverEmail.trim())) { setOwnError(t("emailInvalid")); return; }
    setOwnBusy(true); setOwnError("");
    try { await recoverByEmail(recoverEmail.trim()); setRecoverSent(true); } catch { setOwnError(t("errorBody")); }
    finally { setOwnBusy(false); }
  };

  // ── what is shown ───────────────────────────────────────────────────
  const activeCount = (f.category ? 1 : 0) + (f.type ? 1 : 0) + (f.tag ? 1 : 0) + (f.min || f.max ? 1 : 0) + (f.cur !== "USD" ? 1 : 0) + (f.sort !== "newest" ? 1 : 0);
  const filtersActive = !!(f.q || activeCount);
  const clearFilters = () => { setQLive(""); setF(DEFAULTS); };
  const cartCount = cart.length;
  const openFilters = () => { setDraft(f); setFiltersOpen(true); };
  const labelFor = useCallback((it: ExploreItem) => (it.mediaType === "VIDEO" ? t("clip") : t("photo")), [t]);
  const titles = useMemo(() => cardTitles(list, labelFor), [list, labelFor]);
  const titleOf = (it: ExploreItem) => titles.get(it.id) || it.title || labelFor(it);

  // Featured creators come from what is loaded.
  const creators = useMemo(() => {
    const by = new Map<string, ExploreItem[]>();
    for (const it of items) by.set(it.creator.id, [...(by.get(it.creator.id) ?? []), it]);
    return [...by.entries()].map(([id, rows]) => ({ id, name: rows[0].creator.name, logo: rows[0].creator.logo, rows })).sort((a, b) => b.rows.length - a.rows.length);
  }, [items]);
  const found = (() => {
    if (f.saved) return list.length;
    const plain = !f.q && !f.tag && !f.min && !f.max;
    if (plain && facets) {
      const cat = f.category ? facets.categories.find(c => c.name === f.category) : null;
      if (!f.category) return f.type === "VIDEO" ? facets.clips : f.type === "PHOTO" ? facets.total - facets.clips : facets.total;
      if (cat) return f.type === "VIDEO" ? cat.clips : f.type === "PHOTO" ? cat.count - cat.clips : cat.count;
    }
    return done ? list.length : null;
  })();
  const emptyShown = !failed && !listLoading && list.length === 0;

  const trending = (facets?.tags.slice(0, 4).map(g => ({ key: g.name, label: g.name, tag: g.name })) ?? []);
  const trendingShown = trending.length ? trending : (facets?.categories.slice(0, 4).map(c => ({ key: c.name, label: c.label, tag: "", category: c.name })) ?? []);

  const sorts: [Sort, string][] = [["newest", t("sortNewest")], ["popular", t("sortPopular")], ["price_asc", t("sortPriceAsc")], ["price_desc", t("sortPriceDesc")]];
  const openTile = (from: HTMLElement | null, it: ExploreItem) => { opener.current = from; setExtras(prev => (prev.some(p => p.id === it.id) ? prev : [...prev, it])); showItem(it.id, false); };

  return {
    f, setF, qLive, setQLive, urlReady, setUrlReady, filtersOpen, setFiltersOpen,
    draft, setDraft, items, setItems, cursor, setCursor, loading, setLoading,
    failed, setFailed, done, setDone, facets, setFacets, openId, setOpenId,
    extras, setExtras, drawer, setDrawer, cart, setCart, saves, setSaves,
    toast, setToast, savedItems, setSavedItems, savedBusy, setSavedBusy, suggest, setSuggest,
    railClips, setRailClips, quote, setQuote, quoteBusy, setQuoteBusy, email, setEmail,
    emailError, setEmailError, showPay, setShowPay, payItems, setPayItems, payCurrency, setPayCurrency,
    payAmount, setPayAmount, refid, setRefid, bought, setBought, removedNote, setRemovedNote,
    ownOpen, setOwnOpen, code, setCode, ownBusy, setOwnBusy, ownError, setOwnError,
    unlocked, setUnlocked, recoverEmail, setRecoverEmail, recoverSent, setRecoverSent, fRef, basePath,
    patch, skipFirst, abortRef, sentinelRef, queryKey, baseQuery, load, facetsRun,
    pushedViewer, prevQuery, inCart, snapOf, toastTimer, showToast, setCartTo, removeFromCart,
    fly, toggleCart, addMany, cartTotal, toggleSave, list, savedFresh, listLoading,
    opener, openIndex, openItem, showItem, step, openAny, closeViewer, startCheckout,
    onPaid, submitCode, submitRecover, activeCount, filtersActive, clearFilters, cartCount, openFilters,
    labelFor, titles, titleOf, creators, found, emptyShown, trending, trendingShown,
    sorts, openTile,
  };
}
export type Shop = ReturnType<typeof useExplore>;
