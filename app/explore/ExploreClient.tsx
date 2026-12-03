"use client";

import { HERO_SLIDE_MS, pickHeroSlides, slidePosition } from "./heroSlides";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import "bootstrap-icons/font/bootstrap-icons.css";
import "./explore.css";
import Navbar from "../components/navbar";
import XentriPayModal from "../components/XentriPayModal";
import PurchaseSuccessModal from "../components/PurchaseSuccessModal";
import type { MultiAlbumPurchaseItem } from "@/lib/APIs/payments/xentripay";
import {
  clock, fetchFacets, fetchFeed, fetchItem, fetchQuote, money, recoverByEmail, unlockByCode,
  type ExploreItem, type Facets, type FeedQuery, type Quote, type Unlocked,
} from "./exploreApi";
import { columnsFor, layoutColumns } from "./masonry";
import { cardTitles, normalizeItem } from "./exploreTitles";
import ExploreViewer from "./ExploreViewer";
import { ClipTilePreview } from "./MovingPreview";

const CURRENCIES = ["USD", "EUR", "GBP", "RWF", "KES"];
const PREVIEW_CCYS = ["USD", "RWF", "EUR", "KES", "UGX", "TZS"];
const CART_KEY = "connekyt:explore:cart:v1";
const SAVES_KEY = "connekyt:explore:saves:v1";
const GAP_DESKTOP = 14;
const GAP_PHONE = 10;
const CAPTION_PHONE = 62; // phone tile caption: title, creator and price (fixed so the masonry can be computed)

type CartSnap = { id: string; title: string | null; thumbnailUrl: string | null; mediaType: string; price?: number | null; cur?: string };
type T = ReturnType<typeof useTranslations>;
type Sort = NonNullable<FeedQuery["sort"]>;

/** Everything the viewer can choose. All of it lives in the URL query, so a result can be shared and Back works. */
interface F {
  q: string; type: "" | "PHOTO" | "VIDEO"; category: string; tag: string; sort: Sort; min: string; max: string; cur: string;
  saved: boolean;
}
const DEFAULTS: F = { q: "", type: "", category: "", tag: "", sort: "newest", min: "", max: "", cur: "USD", saved: false };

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

const ratioOf = (it: ExploreItem) => Math.min(2.2, Math.max(0.5, it.aspectRatio || (it.width && it.height ? it.width / it.height : 4 / 3)));
const profileHref = (id: string) => `/user/photographers/view-profile?id=${encodeURIComponent(id)}`;
const initialOf = (name: string) => (name.trim()[0] || "C").toUpperCase();
const SIZES = "(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw";
const srcsetOf = (it: ExploreItem) => (it.srcset?.["640"] && it.srcset?.["1600"] ? `${it.srcset["640"]} 640w, ${it.srcset["1600"]} 1600w` : undefined);

export default function ExploreClient({ initial = null, initialFacets = null, initialItemId = null }: {
  initial?: { items: ExploreItem[]; nextCursor: string | null } | null; initialFacets?: Facets | null; initialItemId?: string | null;
}) {
  const t = useTranslations("explore");
  const rootRef = useRef<HTMLElement | null>(null);

  // ── layout: navbar height and column count ──────────────────────────
  const [ready, setReady] = useState(false);
  const [cols, setCols] = useState(4);
  const [colW, setColW] = useState(280);
  const [phone, setPhone] = useState(false);
  const [stuck, setStuck] = useState(false); // phone: the hero has scrolled away, so only the slim search bar stays
  const feedRef = useRef<HTMLDivElement | null>(null);
  const heroRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    document.body.classList.add("xp-page");
    const measure = () => {
      const bar = Array.from(document.querySelectorAll<HTMLElement>(".fixed")).find(e => {
        const r = e.getBoundingClientRect();
        return r.top <= 1 && r.height > 30 && r.height < 140 && r.width >= window.innerWidth * 0.9;
      });
      if (bar && rootRef.current) {
        const hgt = `${Math.round(bar.getBoundingClientRect().height)}px`;
        if (window.scrollY < 4) rootRef.current.style.setProperty("--xp-nav", hgt);
        rootRef.current.style.setProperty("--xp-sticky", hgt);
      }
      const n = columnsFor(window.innerWidth);
      setCols(n);
      setPhone(window.innerWidth < 640);
      const w = feedRef.current?.clientWidth || window.innerWidth - 24;
      const gap = window.innerWidth < 640 ? GAP_PHONE : GAP_DESKTOP;
      setColW(Math.max(80, (w - gap * (n - 1)) / n));
      const hero = heroRef.current;
      setStuck(!!hero && hero.getBoundingClientRect().bottom < ((bar?.getBoundingClientRect().height) || 64) + 4);
      setReady(true);
    };
    measure();
    const late = setTimeout(measure, 400);
    let raf = 0;
    let settle: ReturnType<typeof setTimeout> | null = null;
    // The header shrinks with a transition after the scroll, so measure again once it has settled.
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; measure(); });
      if (settle) clearTimeout(settle);
      settle = setTimeout(measure, 350);
    };
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { clearTimeout(late); window.removeEventListener("resize", measure); window.removeEventListener("scroll", onScroll); document.body.classList.remove("xp-page"); };
  }, []);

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
  const [sortOpen, setSortOpen] = useState(false);
  const [showAllCreators, setShowAllCreators] = useState(false);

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
  const heroItems = useRef<ExploreItem[]>((initial?.items ?? []).map(normalizeItem));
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
  const snapOf = (it: ExploreItem): CartSnap => ({ id: it.id, title: it.title, thumbnailUrl: it.thumbnailUrl, mediaType: it.mediaType, price: it.price.amount, cur: it.price.currency });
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
    Object.assign(el.style, { position: "fixed", zIndex: "90", left: `${a.left}px`, top: `${a.top}px`, width: "56px", height: "56px", objectFit: "cover", borderRadius: "12px", pointerEvents: "none", boxShadow: "0 6px 20px rgba(8,20,45,.35)" });
    document.body.appendChild(el);
    const dx = window.innerWidth - 24 - 90 - a.left, dy = window.innerHeight - 24 - 28 - a.top;
    const anim = el.animate([{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(.35)`, opacity: 0.2 }], { duration: 450, easing: "cubic-bezier(.4,0,.2,1)" });
    anim.onfinish = () => el.remove();
  };
  const toggleCart = (it: ExploreItem, from?: HTMLElement | null) => {
    if (cart.some(c => c.id === it.id)) { setCartTo(cart.filter(c => c.id !== it.id)); return; }
    setCartTo([...cart, snapOf(it)]);
    fly(from ?? null, it.thumbnailUrl);
    showToast(it.id, t("addedToCart", { title: it.title || (it.mediaType === "VIDEO" ? t("clip") : t("photo")) }));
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
  const [hoverId, setHoverId] = useState<string | null>(null);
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
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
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
      if (e.key === "Escape") closeViewer();
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "Tab" && sheetRef.current) {
        // keep Tab inside the viewer
        const nodes = Array.from(sheetRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), iframe, input, [tabindex]:not([tabindex='-1'])")).filter(n => n.offsetParent !== null);
        if (!nodes.length) return;
        const first = nodes[0]; const last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openItem, step, closeViewer]);
  // The cart drawer: Escape closes it, Tab stays inside it, focus lands on it when it opens.
  const drawerRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!drawer) return;
    const first = drawerRef.current?.querySelector<HTMLElement>("button, input, a[href]");
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setDrawer(false); return; }
      if (e.key !== "Tab" || !drawerRef.current) return;
      const nodes = Array.from(drawerRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input, [tabindex]:not([tabindex='-1'])")).filter(n => n.offsetParent !== null);
      if (!nodes.length) return;
      const a = nodes[0], z = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer]);
  const locked = !!openItem || filtersOpen || drawer;
  useEffect(() => {
    if (!locked) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [locked]);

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

  // ── card hover preview (one clip at a time, fine pointers only) ─────
  const onEnter = (it: ExploreItem) => {
    if (it.mediaType !== "VIDEO" || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setHoverId(it.id), 280);
  };
  const onLeave = () => { if (hoverTimer.current) clearTimeout(hoverTimer.current); setHoverId(null); };

  // ── what is shown ───────────────────────────────────────────────────
  const activeCount = (f.category ? 1 : 0) + (f.type ? 1 : 0) + (f.tag ? 1 : 0) + (f.min || f.max ? 1 : 0) + (f.cur !== "USD" ? 1 : 0) + (f.sort !== "newest" ? 1 : 0);
  const filtersActive = !!(f.q || activeCount);
  const clearFilters = () => { setQLive(""); setF(DEFAULTS); };
  const cartCount = cart.length;
  const openFilters = () => { setDraft(f); setFiltersOpen(true); };
  const labelFor = useCallback((it: ExploreItem) => (it.mediaType === "VIDEO" ? t("clip") : t("photo")), [t]);
  const titles = useMemo(() => cardTitles(list, labelFor), [list, labelFor]);
  const titleOf = (it: ExploreItem) => titles.get(it.id) || it.title || labelFor(it);

  useEffect(() => {
    if (!filtersOpen && !sortOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setFiltersOpen(false); setSortOpen(false); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filtersOpen, sortOpen]);

  // Featured creators come from what is loaded.
  const creators = useMemo(() => {
    const by = new Map<string, ExploreItem[]>();
    for (const it of items) by.set(it.creator.id, [...(by.get(it.creator.id) ?? []), it]);
    return [...by.entries()].map(([id, rows]) => ({ id, name: rows[0].creator.name, logo: rows[0].creator.logo, rows })).sort((a, b) => b.rows.length - a.rows.length);
  }, [items]);
  // ── masonry ─────────────────────────────────────────────────────────
  const gap = phone ? GAP_PHONE : GAP_DESKTOP;
  const showSkeleton = listLoading && !failed;
  const skeletonCount = list.length === 0 ? cols * 3 : cols;
  const skeletonHeights = useMemo(() => Array.from({ length: skeletonCount }, (_, i) => Math.round(colW * (0.7 + ((i * 37) % 80) / 100))), [skeletonCount, colW]);
  const entries = useMemo(() => {
    const real = list.map(it => colW / ratioOf(it) + (phone ? CAPTION_PHONE : 0));
    return showSkeleton ? [...real, ...skeletonHeights] : real;
  }, [list, colW, phone, showSkeleton, skeletonHeights]);
  const columns = useMemo(() => layoutColumns(entries, cols, gap), [entries, cols, gap]);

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

  // the hero pictures: a few landscape photos from the first page, cycled like the photographer cards
  const slides = useMemo(() => pickHeroSlides(heroItems.current), []);
  const [slideAt, setSlideAt] = useState(0);
  useEffect(() => {
    if (slides.length <= 1) return;
    const id = setInterval(() => { if (!document.hidden) setSlideAt(i => (i + 1) % slides.length); }, HERO_SLIDE_MS);
    return () => clearInterval(id);
  }, [slides.length]);
  const hero = slides[slideAt] ?? null;
  const trending = (facets?.tags.slice(0, 4).map(g => ({ key: g.name, label: g.name, tag: g.name })) ?? []);
  const trendingShown = trending.length ? trending : (facets?.categories.slice(0, 4).map(c => ({ key: c.name, label: c.label, tag: "", category: c.name })) ?? []);

  const sorts: [Sort, string][] = [["newest", t("sortNewest")], ["popular", t("sortPopular")], ["price_asc", t("sortPriceAsc")], ["price_desc", t("sortPriceDesc")]];
  const sortLabel = sorts.find(s => s[0] === f.sort)?.[1] || t("sortNewest");
  const goGallery = () => feedRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  const openTile = (e: { currentTarget: HTMLElement }, it: ExploreItem) => { opener.current = e.currentTarget; showItem(it.id, false); };

  const renderTile = (it: ExploreItem, order: number) => {
    const video = it.mediaType === "VIDEO";
    const isSaved = saves.includes(it.id);
    const title = titleOf(it);
    return (
      <article key={it.id} className="xp-card" onMouseEnter={() => onEnter(it)} onMouseLeave={onLeave}>
        <div className="xp-media xp-wm" style={{ aspectRatio: String(ratioOf(it)) }}
          role="button" tabIndex={0} aria-label={`${t("openItem")}: ${title}, ${it.creator.name}`}
          onClick={e => openTile(e, it)} onFocus={() => { if (video) setHoverId(it.id); }} onBlur={() => setHoverId(null)}
          onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openTile(e, it); } else if ((e.key === "a" || e.key === "A") && !e.ctrlKey && !e.metaKey) { e.preventDefault(); toggleCart(it, e.currentTarget.querySelector("img")); } }}>
          {it.thumbnailUrl && (
            <img src={it.thumbnailUrl} alt="" width={640} height={Math.round(640 / ratioOf(it))} loading={order < 6 ? "eager" : "lazy"} fetchPriority={order < 2 ? "high" : undefined} decoding="async"
              srcSet={srcsetOf(it)} sizes={SIZES} />
          )}
          {video && it.previewVideoUrl && <ClipTilePreview item={it} label={title} active={hoverId === it.id} />}
          {video && <span className="xp-badge"><i className="bi bi-play-fill" aria-hidden /> {clock(it.durationSeconds) || t("clip")}</span>}
          <div className="xp-ov" aria-hidden>
            <b>{title}</b>
            <span><span className="xp-ovn">{it.creator.name}</span><span className="xp-ovp">{money(it.price.amount, it.price.currency)}</span></span>
            <span className="xp-ovpill">{inCart(it.id) ? t("inCartChip") : t("addToCart")}</span>
          </div>
        </div>
        <button className={`xp-add${inCart(it.id) ? " on" : ""}`} aria-pressed={inCart(it.id)} aria-label={`${inCart(it.id) ? t("removeFromCart") : t("addToCart")}: ${title}`}
          onClick={e => { e.stopPropagation(); toggleCart(it, (e.currentTarget.parentElement?.querySelector(".xp-media img") as HTMLElement | null) ?? e.currentTarget); }}>
          <i className={`bi ${inCart(it.id) ? "bi-check-lg" : "bi-plus-lg"}`} aria-hidden />
        </button>
        <div className="xp-tileacts">
          <button className="xp-round on-media" aria-pressed={isSaved} aria-label={isSaved ? t("saved") : t("save")} onClick={() => toggleSave(it.id)}>
            <i className={`bi ${isSaved ? "bi-heart-fill" : "bi-heart"}`} aria-hidden />
          </button>
        </div>
        <div className="xp-cap">
          <b className="xp-title">{title}</b>
          <div className="xp-caprow"><span className="xp-cname">{it.creator.name}</span><b className="xp-cprice">{money(it.price.amount, it.price.currency)}</b></div>
        </div>
      </article>
    );
  };

  const chips = (
    <div className="xp-chips" role="group" aria-label={t("filters")}>
      <button className="xp-chip" aria-pressed={!f.type && !f.category && !f.tag && !f.saved} onClick={() => patch({ type: "", category: "", tag: "", saved: false })}>{t("all")}</button>
      <button className="xp-chip" aria-pressed={f.type === "PHOTO"} onClick={() => patch({ saved: false, type: f.type === "PHOTO" ? "" : "PHOTO" })}>{t("photos")}</button>
      <button className="xp-chip" aria-pressed={f.type === "VIDEO"} onClick={() => patch({ saved: false, type: f.type === "VIDEO" ? "" : "VIDEO" })}>{t("clips")}</button>
      {facets?.categories.map(c => (
        <button key={c.name} className="xp-chip" aria-pressed={f.category === c.name} onClick={() => patch({ saved: false, category: f.category === c.name ? "" : c.name })}>
          {c.label}<small>{c.count}</small>
        </button>
      ))}
    </div>
  );

  const savedBtn = <button className="xp-pill" aria-pressed={f.saved} onClick={() => patch({ saved: !f.saved })}><i className="bi bi-bookmark" aria-hidden /> {t("saved")}{saves.length > 0 ? ` · ${saves.length}` : ""}</button>;
  const cartBtn = (
    <button className="xp-pill primary" onClick={() => setDrawer(true)} aria-label={cartCount > 0 ? t("cartCount", { n: cartCount }) : t("cart")}>
      <i className="bi bi-bag" aria-hidden /> {cartCount > 0 ? t("cartCount", { n: cartCount }) : t("cart")}
    </button>
  );
  const filtersBtn = (
    <button className="xp-pill" onClick={openFilters} aria-haspopup="dialog" aria-label={activeCount ? t("filtersWith", { n: activeCount }) : t("filters")}>
      <i className="bi bi-sliders" aria-hidden /> {activeCount ? t("filtersWith", { n: activeCount }) : t("filters")}
    </button>
  );

  const creatorCard = (c: (typeof creators)[number]) => (
    <article className="xp-creator" key={c.id}>
      <Link className="xp-mosaic" href={profileHref(c.id)} aria-label={`${c.name}, ${t("itemsCount", { n: c.rows.length })}`}>
        <span className="m0">{c.rows[0]?.thumbnailUrl && <img src={c.rows[0].thumbnailUrl} alt="" loading="lazy" width={320} height={240} />}</span>
        <span className="m1">{c.rows[1]?.thumbnailUrl && <img src={c.rows[1].thumbnailUrl} alt="" loading="lazy" width={160} height={120} />}</span>
        <span className="m2">{c.rows[2]?.thumbnailUrl && <img src={c.rows[2].thumbnailUrl} alt="" loading="lazy" width={160} height={120} />}</span>
      </Link>
      <div className="xp-cfoot">
        <span className="xp-av" aria-hidden>{c.logo ? <img src={c.logo} alt="" /> : initialOf(c.name)}</span>
        <div><b>{c.name}</b><small>{t("itemsCount", { n: c.rows.length })}</small></div>
        <Link className="xp-btn xp-view" href={profileHref(c.id)}>{t("viewCreator")}</Link>
      </div>
    </article>
  );

  const searchField = (id: string, withBtn: boolean) => (
    <form className="xp-hsearch" role="search" onSubmit={e => { e.preventDefault(); patch({ q: qLive.trim() }); goGallery(); }}>
      <i className="bi bi-search" aria-hidden />
      <input id={id} type="search" value={qLive} onChange={e => setQLive(e.target.value)} aria-label={t("searchPlaceholder")} placeholder={t("searchShort")} enterKeyHint="search" />
      {qLive && <button type="button" className="xp-x" aria-label={t("clearAll")} onClick={() => { setQLive(""); patch({ q: "" }); }}><i className="bi bi-x-lg" aria-hidden /></button>}
      {withBtn && <button type="submit" className="xp-go">{t("searchBtn")}</button>}
      <button type="button" className="xp-fcircle" aria-label={activeCount ? t("filtersWith", { n: activeCount }) : t("filters")} aria-haspopup="dialog" onClick={openFilters}><i className="bi bi-sliders" aria-hidden />{activeCount > 0 && <span>{activeCount}</span>}</button>
    </form>
  );

  const creatorsBlock = !f.saved && !f.q && creators.length > 0 && (
    <section className="xp-sec xp-creators" aria-labelledby="xp-ct">
      <div className="xp-sechead"><h2 id="xp-ct">{t("featured")}</h2><button className="xp-linkbtn" aria-expanded={showAllCreators} onClick={() => setShowAllCreators(v => !v)}><span className="xp-hs">{t("seeAll")}</span><span className="xp-hl">{`${t("seeAllCreators")} →`}</span></button></div>
      <div className={`xp-crow${showAllCreators ? " all" : ""}`}>{(showAllCreators ? creators : creators.slice(0, 8)).map(creatorCard)}</div>
    </section>
  );

  return (
    <>
      <Navbar />
      <main className="xp" ref={rootRef}>
        <section className="xp-hero" ref={heroRef} aria-labelledby="xp-title">
          {slides.length > 0 && (
            <div className="xp-heroslides" aria-hidden>
              {slides.map((it, i) => (
                <img key={it.id} className={`xp-heroimg xp-heroslide--${slidePosition(i, slideAt, slides.length)}`} src={it.previewUrl!} alt="" width={it.width || 1600} height={it.height || 1067}
                  {...(i === 0 ? { fetchPriority: "high" as const } : { loading: "lazy" as const })} decoding="async"
                  srcSet={srcsetOf(it)} sizes="(max-width: 900px) 320px, 100vw" />
              ))}
            </div>
          )}
          <div className="xp-herofade" aria-hidden />
          <div className="xp-herobody">
            <h1 id="xp-title"><span className="xp-hl">{t("heroTitle")}</span><span className="xp-hs">{t("heroTitleShort")}</span></h1>
            <p><span className="xp-hl">{t("heroSub")}</span><span className="xp-hs">{t("heroSubShort")}</span></p>
            {searchField("xp-q", !phone)}
            {trendingShown.length > 0 && (
              <div className="xp-trend"><span>{t("trending")}:</span>
                {trendingShown.map(g => <button key={g.key} onClick={() => { patch({ tag: g.tag, category: "category" in g ? (g.category as string) : "", saved: false }); goGallery(); }}>{g.label}</button>)}
              </div>
            )}
          </div>
          {(
            <div className="xp-heroacts">
              <button className="xp-hbtn white" onClick={() => setOwnOpen(true)}><i className="bi bi-key" aria-hidden /> {t("alreadyBought")}</button>
              <Link className="xp-hbtn pink" href="/user/auth/signup?userType=Photographer"><i className="bi bi-camera" aria-hidden /> {t("sellCta")}</Link>
            </div>
          )}
          {hero && <span className="xp-credit">{t("photoBy", { name: hero.creator.name })}{hero.categoryLabel ? ` · ${hero.categoryLabel}` : ""}</span>}
        </section>

        <div className="xp-chiprow">{chips}</div>

        {stuck && (
          <div className="xp-slim" role="search">{searchField("xp-q2", false)}</div>
        )}

        {(
          <div className="xp-resbar">
            <div className="xp-wrap xp-resin">
              {chips}
              <div className="xp-resacts">
                <div className="xp-sortwrap">
                  <button className="xp-pill" aria-haspopup="listbox" aria-expanded={sortOpen} aria-label={`${t("sortMenu")}: ${sortLabel}`} onClick={() => setSortOpen(v => !v)}>
                    {sortLabel} <i className={`bi ${sortOpen ? "bi-chevron-up" : "bi-chevron-down"}`} aria-hidden />
                  </button>
                  {sortOpen && (
                    <ul className="xp-sortlist" role="listbox" aria-label={t("sortMenu")}>
                      {sorts.map(([v, l]) => (
                        <li key={v} role="option" aria-selected={f.sort === v}><button onClick={() => { patch({ sort: v }); setSortOpen(false); }}>{l}{f.sort === v && <i className="bi bi-check-lg" aria-hidden />}</button></li>
                      ))}
                    </ul>
                  )}
                </div>
                {filtersBtn}
                {savedBtn}
                {cartBtn}
              </div>
            </div>
          </div>
        )}

        <div className="xp-wrap">
          {creatorsBlock}

          <div className="xp-sechead xp-latest">
            <h2>{f.saved ? t("saved") : t("latest")}
              <small role="status">{found !== null ? t("itemsFound", { n: found }) : t("itemsFoundMore", { n: list.length })}</small>
            </h2>
            <div className="xp-active">
              {filtersActive && <button className="xp-linkbtn" onClick={clearFilters}>{t("clearFilters")}</button>}
            </div>
          </div>

          {(
            <div className={`xp-feed${ready ? "" : " xp-prep"}`} aria-live="polite">
              {failed && (
                <div className="xp-state" role="alert">
                  <h2>{t("errorTitle")}</h2>
                  <p>{t("errorBody")}</p>
                  <button className="xp-btn xp-primary" onClick={() => void load(items.length === 0, cursor)}>{t("retry")}</button>
                </div>
              )}
              {emptyShown && (
                <div className="xp-state">
                  <h2>{f.saved ? t("saved") : t("emptyTitle")}</h2>
                  <p>{f.saved ? t("savedEmpty") : t("emptyBody")}</p>
                  {f.saved && <button className="xp-btn" onClick={() => patch({ saved: false })}>{t("seeAll")}</button>}
                  {!f.saved && filtersActive && <button className="xp-btn" onClick={clearFilters}>{t("clearFilters")}</button>}
                </div>
              )}
              {!f.saved && !filtersActive && railClips.length > 0 && (
                <section className="xp-rail" aria-labelledby="xp-railt">
                  <div className="xp-railhead">
                    <h2 id="xp-railt">{t("clipsHighlights")}</h2>
                    <span className="xp-meta">{t("railHint", { s: railClips[0]?.previewSeconds || railClips[0]?.previewClipSeconds || 10 })}</span>
                    <button className="xp-link" onClick={() => patch({ saved: false, type: "VIDEO" })}>{t("seeAll")}</button>
                  </div>
                  <div className="xp-railrow">
                    {railClips.map(it => {
                      const title = titleOf(it);
                      return (
                        <article key={it.id} className="xp-railcard">
                          <div className="xp-railmedia" role="button" tabIndex={0} aria-label={`${t("openItem")}: ${title}, ${it.creator.name}`}
                            onClick={e => openTile(e, it)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openTile(e, it); } }}>
                            {it.thumbnailUrl && <img src={it.thumbnailUrl} alt="" width={270} height={480} loading="lazy" decoding="async" />}
                            <ClipTilePreview item={it} label={title} whenVisible />
                            <span className="xp-badge"><i className="bi bi-play-fill" aria-hidden /> {clock(it.fullDurationSeconds || it.durationSeconds) || t("clip")}</span>
                            <div className="xp-ov" aria-hidden><b>{title}</b><span><span className="xp-ovn">{it.creator.name}</span><span className="xp-ovp">{money(it.price.amount, it.price.currency)}</span></span></div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}
              {f.saved && !savedBusy && savedFresh.length > 0 && (
                <div className="xp-banner" role="status">
                  <div><b>{t("savedNotInCart", { n: savedFresh.length })}</b><span className="xp-meta">{t("savedBannerSub", { total: money(savedFresh.reduce((a, i) => a + (i.price.amount || 0), 0), savedFresh[0].price.currency) })}</span></div>
                  <button className="xp-btn xp-primary" onClick={() => addMany(savedFresh)}><i className="bi bi-bag-plus" aria-hidden /> {t("addAllToCart")}</button>
                </div>
              )}
              <div className="xp-masonry" ref={feedRef} style={{ gap }}>
                {columns.map((idxs, c) => (
                  <div className="xp-col" key={c} style={{ gap }}>
                    {idxs.map(i => (i < list.length
                      ? renderTile(list[i], i)
                      : <div key={`s${i}`} className="xp-skel" style={{ height: entries[i] }} aria-hidden />))}
                  </div>
                ))}
              </div>
              <div ref={sentinelRef} style={{ height: 1 }} />
              {!listLoading && !failed && (f.saved || done) && list.length > 0 && <p className="xp-end">{t("endOfList")}</p>}
            </div>
          )}
        </div>

        {(
          <div className="xp-dock" role="group" aria-label={t("cart")}>
            {savedBtn}
            <button className="xp-pill" onClick={() => setOwnOpen(true)}><i className="bi bi-key" aria-hidden /> {t("boughtShort")}</button>
            {cartBtn}
          </div>
        )}

        {filtersOpen && (
          <>
            <div className="xp-fscrim" onClick={() => setFiltersOpen(false)} aria-hidden />
            <aside className="xp-filters" role="dialog" aria-modal="true" aria-label={t("filtersTitle")}>
              <div className="xp-fhead">
                <h2>{t("filtersTitle")}</h2>
                <button className="xp-round" onClick={() => setFiltersOpen(false)} aria-label={t("close")}><i className="bi bi-x-lg" aria-hidden /></button>
              </div>
              <div className="xp-fbody">
                <div className="xp-fgroup">
                  <div className="xp-flabel">{t("type")}</div>
                  <div className="xp-fchips">
                    {([["", t("all")], ["PHOTO", t("photos")], ["VIDEO", t("clips")]] as const).map(([v, l]) => (
                      <button key={v} className="xp-chip" aria-pressed={draft.type === v} onClick={() => setDraft({ ...draft, type: v })}>{l}</button>
                    ))}
                  </div>
                </div>
                <label className="xp-fgroup"><span className="xp-flabel">{t("allCategories")}</span>
                  <select className="xp-select" value={draft.category} onChange={e => setDraft({ ...draft, category: e.target.value })}>
                    <option value="">{t("allCategories")}</option>
                    {facets?.categories.map(c => <option key={c.name} value={c.name}>{c.label} ({c.count})</option>)}
                  </select>
                </label>
                <div className="xp-fgroup">
                  <div className="xp-flabel">{t("priceLabel")}</div>
                  <div className="xp-prices">
                    <label className="xp-pin"><span>{draft.cur}</span><input inputMode="decimal" aria-label={t("minPrice")} placeholder="0" value={draft.min} onChange={e => setDraft({ ...draft, min: e.target.value.replace(/[^\d.]/g, "") })} /></label>
                    <label className="xp-pin"><span>{draft.cur}</span><input inputMode="decimal" aria-label={t("maxPrice")} placeholder={facets?.maxPrice ? String(Math.round(facets.maxPrice)) : "50"} value={draft.max} onChange={e => setDraft({ ...draft, max: e.target.value.replace(/[^\d.]/g, "") })} /></label>
                  </div>
                </div>
                <label className="xp-fgroup"><span className="xp-flabel">{t("currency")}</span>
                  <select className="xp-select" value={draft.cur} onChange={e => setDraft({ ...draft, cur: e.target.value })}>{CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}</select>
                </label>
                <div className="xp-fgroup xp-fsort">
                  <div className="xp-flabel">{t("sortLabel")}</div>
                  <div className="xp-fchips">
                    {sorts.map(([v, l]) => <button key={v} className="xp-chip" aria-pressed={draft.sort === v} onClick={() => setDraft({ ...draft, sort: v })}>{l}</button>)}
                  </div>
                </div>
              </div>
              <div className="xp-ffoot">
                <button className="xp-btn" onClick={() => setDraft({ ...DEFAULTS, q: draft.q, saved: draft.saved, tag: draft.tag })}>{t("clearAll")}</button>
                <button className="xp-btn xp-primary" onClick={() => { setF({ ...draft }); setFiltersOpen(false); }}>{t("apply")}</button>
              </div>
            </aside>
          </>
        )}

        {openItem && (
          <div className="xp-modal" role="dialog" aria-modal="true" aria-label={titleOf(openItem)} onClick={closeViewer}>
            <div className="xp-sheet viewer" ref={sheetRef} onClick={e => e.stopPropagation()}>
              <ExploreViewer item={openItem} title={titleOf(openItem)} t={t} currency={f.cur} onClose={closeViewer} index={openIndex} total={list.length}
                onPrev={openIndex > 0 ? () => step(-1) : undefined} onNext={openIndex >= 0 && openIndex < list.length - 1 ? () => step(1) : undefined}
                inCart={inCart(openItem.id)} onCart={() => toggleCart(openItem)} onBuy={() => { if (!inCart(openItem.id)) toggleCart(openItem); closeViewer(); setDrawer(true); }}
                saved={saves.includes(openItem.id)} onSave={() => toggleSave(openItem.id)} onOpen={openAny}
                owned={unlocked?.items.find(u => u.id === openItem.id && u.playUrl) || null} onUnlock={() => setOwnOpen(true)} />
            </div>
          </div>
        )}

        {cart.length > 0 && !drawer && !showPay && !openItem && (
          <button className="xp-cartpill" onClick={() => setDrawer(true)} aria-label={`${t("cart")} ${cart.length}`}>
            <i className="bi bi-bag" aria-hidden /> {t("cart")} <span className="xp-pillbadge" key={cart.length}>{cart.length}</span>{cartTotal && <span className="xp-pilltotal"> · {cartTotal}</span>}
          </button>
        )}
        {toast && !drawer && (
          <div className="xp-toast" role="status" key={toast.key}>
            <span>{toast.text}</span>
            {toast.id && <button className="xp-link" onClick={() => { removeFromCart(toast.id); setToast(null); }}><i className="bi bi-arrow-counterclockwise" aria-hidden /> {t("undo")}</button>}
          </div>
        )}

        {drawer && (
          <>
            <div className="xp-modal" style={{ justifyContent: "flex-end" }} onClick={() => setDrawer(false)} aria-hidden />
            <aside className="xp-drawer" ref={drawerRef} role="dialog" aria-modal="true" aria-label={t("cart")}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h2 style={{ margin: 0 }}>{t("cart")}{cart.length > 0 ? ` · ${cart.length}` : ""}</h2>
                {cart.length > 0 && <button className="xp-link" onClick={() => setCartTo([])}>{t("clearCart")}</button>}
                <button className="xp-round" onClick={() => setDrawer(false)} aria-label={t("close")}><i className="bi bi-x-lg" aria-hidden /></button>
              </div>
              {removedNote > 0 && <p role="status" className="xp-licence">{t("unavailableRemoved", { n: removedNote })}</p>}
              {cart.length === 0 && (
                <div className="xp-state">
                  <p>{t("cartEmpty")}</p>
                  <button className="xp-btn" onClick={() => setDrawer(false)}>{t("browseExplore")}</button>
                  {suggest.length > 0 && <button className="xp-btn xp-primary" onClick={() => addMany(suggest)}>{t("addSaved")}</button>}
                </div>
              )}
              {cart.map(c => {
                const line = quote?.lines.find(l => l.id === c.id);
                return (
                  <div className="xp-line" key={c.id}>
                    {c.thumbnailUrl && <img src={c.thumbnailUrl} alt="" width={56} height={56} />}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.title || t("clip")}</div>
                      <div className="xp-meta">{c.mediaType === "VIDEO" ? t("clip") : t("photo")}{line ? ` · ${money(line.price, quote!.currency || f.cur)}` : ""}</div>
                    </div>
                    <button className="xp-round" aria-label={t("removeFromCart")}
                      onClick={() => removeFromCart(c.id)}>
                      <i className="bi bi-trash" aria-hidden />
                    </button>
                  </div>
                );
              })}
              {cart.length > 0 && suggest.length > 0 && (
                <div className="xp-suggest"><i className="bi bi-heart" aria-hidden /><span>{t("savedSuggest", { n: suggest.length })}</span><button className="xp-link" onClick={() => addMany(suggest)}>{t("addWord")}</button></div>
              )}
              {cart.length > 0 && (
                <>
                  <div className="xp-total"><span>{t("total")}</span><span>{quoteBusy || !quote ? "…" : money(quote.total, quote.currency || f.cur)}</span></div>
                  <label className="xp-meta" htmlFor="xp-email">{t("emailHint")}</label>
                  <input id="xp-email" className="xp-input" type="email" inputMode="email" autoComplete="email" value={email}
                    aria-invalid={emailError} onChange={e => { setEmail(e.target.value); setEmailError(false); }} placeholder="you@example.com" />
                  {emailError && <p role="alert" className="xp-err">{t("emailInvalid")}</p>}
                  <button className="xp-btn xp-primary" disabled={quoteBusy || !quote} onClick={() => void startCheckout()}>{t("continuePay")}</button>
                  <p className="xp-licence">{t("licenceLine")} <Link href="/explore/license">{t("viewLicence")}</Link></p>
                </>
              )}
            </aside>
          </>
        )}

        {showPay && payItems.length > 0 && (
          <XentriPayModal
            isOpen={showPay} onClose={() => setShowPay(false)} onSuccess={onPaid}
            paymentType="multi_album_purchase" amount={payAmount} currencyCode={payCurrency} currencyId={payCurrency}
            multiAlbumItems={payItems} viewerEmail={email} showDonationPrompt darkMode title="Connekyt Explore"
            subtitle={t("payingFor", { n: payItems.reduce((s, g) => s + g.photoIds.length, 0) })} />
        )}

        {refid && (
          <PurchaseSuccessModal refid={refid} email={email}
            items={bought.map(b => ({ imageId: b.id, fileUrl: b.thumbnailUrl || "" }))}
            onClose={() => { setRefid(null); setBought([]); }} />
        )}

        {ownOpen && (
          <div className="xp-modal dlg" role="dialog" aria-modal="true" aria-label={t("alreadyBought")} onClick={() => setOwnOpen(false)}>
            <div className="xp-sheet dialog" onClick={e => e.stopPropagation()}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h2 style={{ margin: 0 }}>{t("alreadyBought")}</h2>
                <button className="xp-round" onClick={() => setOwnOpen(false)} aria-label={t("close")}><i className="bi bi-x-lg" aria-hidden /></button>
              </div>
              {!unlocked && (
                <>
                  <label className="xp-meta" htmlFor="xp-code">{t("codeHint")}</label>
                  <input id="xp-code" className="xp-input" value={code} onChange={e => { setCode(e.target.value); setOwnError(""); }} placeholder="ABCD1234" autoCapitalize="characters" />
                  <button className="xp-btn xp-primary" disabled={ownBusy || code.trim().length < 4} onClick={() => void submitCode()}>{t("unlock")}</button>
                  <hr style={{ border: 0, borderTop: "1px solid var(--xp-line)", width: "100%" }} />
                  <h3 style={{ margin: 0, fontSize: 18 }}>{t("recoverTitle")}</h3>
                  <p className="xp-meta" style={{ margin: 0 }}>{t("recoverBody")}</p>
                  <input className="xp-input" type="email" value={recoverEmail} onChange={e => { setRecoverEmail(e.target.value); setOwnError(""); }} placeholder="you@example.com" aria-label="Email" />
                  <button className="xp-btn" disabled={ownBusy} onClick={() => void submitRecover()}>{t("sendLink")}</button>
                  {recoverSent && <p role="status" className="xp-meta">{t("recoverSent")}</p>}
                  {ownError && <p role="alert" className="xp-err">{ownError}</p>}
                </>
              )}
              {unlocked && (
                <>
                  <a className="xp-btn xp-primary" href={unlocked.zipUrl}>{t("zip")}</a>
                  <div className="xp-grid2">
                    {unlocked.items.map(u => (
                      <div key={u.id} className="xp-line" style={{ flexDirection: "column", alignItems: "stretch" }}>
                        {u.thumbnailUrl && <img src={u.thumbnailUrl} alt="" width={150} height={110} style={{ width: "100%", height: 110 }} />}
                        <span className="xp-meta">{u.title || (u.mediaType === "VIDEO" ? t("clip") : t("photo"))}</span>
                        <a className="xp-btn" href={u.viewUrl || u.downloadUrl} download>{t("download")}</a>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </main>
    </>
  );
}
