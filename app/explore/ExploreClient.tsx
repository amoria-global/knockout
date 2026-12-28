"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { THEME_SCRIPT, useTheme, useThemedPage } from "@/lib/theme/theme";
import Navbar from "../components/navbar";
import Notes from "../landing/Notes";
import Title from "../landing/Title";
import { useExploreCopy } from "./copy";
import { clock, money, type ExploreItem, type Facets } from "./exploreApi";
import { normalizeItem } from "./exploreTitles";
import Field from "./Field";
import Finder from "./Finder";
import Icon from "./Icon";
import Look from "./Look";
import { columnsFor, layoutColumns } from "./masonry";
import { ClipTilePreview } from "./MovingPreview";
import { useExplore, type Sort } from "./useExplore";
import { Basket, Bought, Filters } from "./Windows";
import "../components/sizes.css";
import "../styles/base.css";
import "../styles/viewer.css";
import "./explore.css";

const Footer = dynamic(() => import("../components/footer"));
const XentriPayModal = dynamic(() => import("../components/XentriPayModal"), { ssr: false });
const PurchaseSuccessModal = dynamic(() => import("../components/PurchaseSuccessModal"), { ssr: false });

/** Under each photo: its name, who made it and the price. Always the same height, so the columns can be worked out. */
const CAPTION = 76;
const ratioOf = (it: ExploreItem) => Math.min(2.2, Math.max(0.5, it.aspectRatio || (it.width && it.height ? it.width / it.height : 4 / 3)));
const profileHref = (id: string) => `/user/photographers/view-profile?id=${encodeURIComponent(id)}`;

/**
 * Explore, where photos and clips are sold: an endless wall to wander over, the shop under it, and the people who made it.
 * useExplore.ts holds everything it knows; the parts here only show it.
 */
export default function ExploreClient({ initial = null, initialFacets = null, initialItemId = null }: {
  initial?: { items: ExploreItem[]; nextCursor: string | null } | null; initialFacets?: Facets | null; initialItemId?: string | null;
}) {
  useThemedPage();
  const night = useTheme() === "dark", t = useTranslations("explore"), c = useExploreCopy();
  const s = useExplore(t, { initial, initialFacets, initialItemId });
  const { f, list } = s;

  // The wall keeps the photos the page came with, whatever is searched for afterwards.
  const [walls, setWalls] = useState<ExploreItem[]>(() => (initial?.items ?? []).filter(i => i.thumbnailUrl).map(normalizeItem));
  useEffect(() => { if (!walls.length && s.items.length && !s.filtersActive) setWalls(s.items.filter(i => i.thumbnailUrl)); }, [walls.length, s.items, s.filtersActive]);

  const feed = useRef<HTMLDivElement>(null), shop = useRef<HTMLElement>(null);
  const [wide, setWide] = useState(1240);
  useEffect(() => {
    const el = feed.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWide(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const cols = columnsFor(wide + 40), gap = wide < 640 ? 10 : 18, colW = (wide - gap * (cols - 1)) / cols;
  const waiting = s.listLoading && !s.failed ? (list.length ? cols : cols * 2) : 0;
  const heights = useMemo(() => [...list.map(it => colW / ratioOf(it) + CAPTION), ...Array.from({ length: waiting }, (_, i) => colW * (0.9 + ((i * 37) % 60) / 100) + CAPTION)], [list, colW, waiting]);
  const columns = useMemo(() => layoutColumns(heights, cols, gap), [heights, cols, gap]);

  const toShop = () => shop.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  const plain = !f.saved && !s.filtersActive;
  const [over, setOver] = useState<string | null>(null);

  const card = (it: ExploreItem, order: number) => {
    const video = it.mediaType === "VIDEO", title = s.titleOf(it), kept = s.saves.includes(it.id), chosen = s.inCart(it.id);
    return (
      <article key={it.id} className="xc" data-on={chosen || undefined} onMouseEnter={() => video && setOver(it.id)} onMouseLeave={() => setOver(null)}>
        <button type="button" className="xc-pic ck-keep-radius" style={{ aspectRatio: String(ratioOf(it)) }} aria-label={`${t("openItem")}: ${title}, ${it.creator.name}`}
          onClick={e => s.openTile(e.currentTarget, it)} onFocus={() => video && setOver(it.id)} onBlur={() => setOver(null)}
          onKeyDown={e => { if ((e.key === "a" || e.key === "A") && !e.ctrlKey && !e.metaKey) { e.preventDefault(); s.toggleCart(it, e.currentTarget.querySelector("img")); } }}>
          {it.thumbnailUrl && <img src={it.thumbnailUrl} alt="" width={640} height={Math.round(640 / ratioOf(it))} loading={order < 5 ? "eager" : "lazy"} decoding="async" draggable={false} />}
          {video && it.previewVideoUrl && <ClipTilePreview item={it} label={title} active={over === it.id} />}
          {video && <span className="xc-time"><Icon name="play" size={14} solid /> {clock(it.fullDurationSeconds || it.durationSeconds) || t("clip")}</span>}
        </button>
        <button type="button" className="xc-heart" aria-pressed={kept} aria-label={`${kept ? t("saved") : t("save")}: ${title}`} onClick={() => s.toggleSave(it.id)}><Icon name="heart" solid={kept} /></button>
        <div className="xc-say">
          <p><b title={title}>{title}</b><Link href={profileHref(it.creator.id)}>{it.creator.name}</Link></p>
          <button type="button" className="xc-buy" aria-pressed={chosen} aria-label={`${chosen ? t("removeFromCart") : t("addToCart")}: ${title}, ${money(it.price.amount, it.price.currency)}`} onClick={e => s.toggleCart(it, e.currentTarget.closest(".xc")?.querySelector("img") ?? null)}>
            {money(it.price.amount, it.price.currency)} <Icon name={chosen ? "check" : "plus"} size={16} />
          </button>
        </div>
      </article>
    );
  };

  const [finding, setFinding] = useState(false);
  // "/" opens the search, as on every large shop, unless somebody is typing or a window is open.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.("input, textarea, select, [contenteditable]") || document.querySelector('[aria-modal="true"]')) return;
      e.preventDefault();
      setFinding(true);
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  const clearWord = () => { s.setQLive(""); s.patch({ q: "" }); };

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Navbar themed />
      <main className="ln xp" data-no-translate="">
        <section className="xh" aria-labelledby="xp-title">
          <Field items={walls} c={c} onOpen={s.openTile} />
          <div className="ln-in xh-in">
            <div><Title as="h1" id="xp-title" text={c.title} /><p>{c.line}</p></div>
            <div>
              <button type="button" className="xs" aria-haspopup="dialog" onClick={() => setFinding(true)}>
                <Icon name="search" size={22} /><span data-word={f.q ? "" : undefined}>{f.q || c.findHint}</span><kbd aria-hidden="true">/</kbd><i>{t("searchBtn")}</i>
              </button>
              <p className="xh-more">
                {s.trendingShown.length > 0 && <span>{t("trending")}{s.trendingShown.map(g => <button key={g.key} type="button" className="ln-text" onClick={() => { s.patch({ tag: g.tag, category: "category" in g ? (g.category as string) : "", saved: false }); toShop(); }}>{("category" in g && c.kinds[g.category as string]) || g.label}</button>)}</span>}
                <button type="button" className="ln-text" onClick={() => s.setOwnOpen(true)}>{t("alreadyBought")}</button>
              </p>
            </div>
          </div>
        </section>

        <section ref={shop} className="xg" aria-labelledby="xp-list">
          <div className="xb">
            <div className="ln-wide xb-in">
              <div className="ln-chips xb-chips" role="group" aria-label={t("filters")}>
                <button type="button" className="ln-chip" aria-pressed={!f.type && !f.category && !f.tag && !f.saved} onClick={() => s.patch({ type: "", category: "", tag: "", saved: false })}>{t("all")}</button>
                <button type="button" className="ln-chip" aria-pressed={f.type === "PHOTO"} onClick={() => s.patch({ saved: false, type: f.type === "PHOTO" ? "" : "PHOTO" })}>{t("photos")}</button>
                <button type="button" className="ln-chip" aria-pressed={f.type === "VIDEO"} onClick={() => s.patch({ saved: false, type: f.type === "VIDEO" ? "" : "VIDEO" })}>{t("clips")}</button>
                {s.facets?.categories.map(x => <button key={x.name} type="button" className="ln-chip" aria-pressed={f.category === x.name} onClick={() => s.patch({ saved: false, category: f.category === x.name ? "" : x.name })}>{c.kinds[x.name] ?? x.label} <small>{x.count}</small></button>)}
                {f.q && <button type="button" className="ln-chip" aria-pressed aria-label={`${t("clearAll")}: ${f.q}`} onClick={clearWord}>{f.q} <Icon name="close" size={12} /></button>}
                {f.tag && <button type="button" className="ln-chip" aria-pressed onClick={() => s.patch({ tag: "" })}>{f.tag} <Icon name="close" size={12} /></button>}
              </div>
              <div className="xb-acts">
                <button type="button" onClick={() => setFinding(true)} aria-haspopup="dialog" aria-label={c.find}><Icon name="search" /></button>
                <label className="xb-sort"><span className="ln-hear">{t("sortMenu")}</span><select value={f.sort} onChange={e => s.patch({ sort: e.target.value as Sort })}>{s.sorts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
                <button type="button" onClick={s.openFilters} aria-haspopup="dialog" aria-label={s.activeCount ? t("filtersWith", { n: s.activeCount }) : t("filters")}><Icon name="filters" /><span>{s.activeCount ? t("filtersWith", { n: s.activeCount }) : t("filters")}</span></button>
                <button type="button" aria-pressed={f.saved} aria-label={`${t("saved")} ${s.saves.length || ""}`.trim()} onClick={() => s.patch({ saved: !f.saved })}><Icon name="heart" solid={f.saved} /><span>{t("saved")}{s.saves.length > 0 ? ` ${s.saves.length}` : ""}</span></button>
                <button type="button" onClick={() => s.setDrawer(true)} aria-haspopup="dialog" aria-label={s.cartCount > 0 ? t("cartCount", { n: s.cartCount }) : t("cart")}><Icon name="bag" /><span>{s.cartCount > 0 ? t("cartCount", { n: s.cartCount }) : t("cart")}</span></button>
              </div>
            </div>
          </div>

          <div className="ln-wide">
            <div className="xg-top">
              <h2 id="xp-list">{f.saved ? t("saved") : f.q ? `“${f.q}”` : t("latest")}</h2>
              <p role="status">{s.listLoading && !list.length ? c.looking : s.found !== null ? t("itemsFound", { n: s.found }) : t("itemsFoundMore", { n: list.length })}</p>
              {s.filtersActive && <button type="button" className="ln-text" onClick={s.clearFilters}>{t("clearFilters")}</button>}
            </div>

            {f.saved && !s.savedBusy && s.savedFresh.length > 0 && (
              <p className="xg-note" role="status"><span><b>{t("savedNotInCart", { n: s.savedFresh.length })}</b> {t("savedBannerSub", { total: money(s.savedFresh.reduce((a, i) => a + (i.price.amount || 0), 0), s.savedFresh[0].price.currency) })}</span><button type="button" className="ln-btn ln-btn-navy" onClick={() => s.addMany(s.savedFresh)}>{t("addAllToCart")}</button></p>
            )}
            {s.failed && <div className="xg-none" role="alert"><h3>{t("errorTitle")}</h3><p>{t("errorBody")}</p><button type="button" className="ln-btn ln-btn-pink" onClick={() => void s.load(s.items.length === 0, s.cursor)}>{t("retry")}</button></div>}
            {s.emptyShown && (
              <div className="xg-none">
                <h3>{f.saved ? t("saved") : t("emptyTitle")}</h3><p>{f.saved ? t("savedEmpty") : t("emptyBody")}</p>
                {(f.saved || s.filtersActive) && <button type="button" className="ln-btn ln-btn-line" onClick={() => (f.saved ? s.patch({ saved: false }) : s.clearFilters())}>{f.saved ? t("seeAll") : t("clearFilters")}</button>}
              </div>
            )}

            {plain && s.railClips.length > 0 && (
              <section className="xr" aria-labelledby="xp-rail">
                <div className="xg-top"><h3 id="xp-rail">{t("clipsHighlights")}</h3><p>{t("railHint", { s: s.railClips[0].previewSeconds || s.railClips[0].previewClipSeconds || 10 })}</p><button type="button" className="ln-text" onClick={() => s.patch({ saved: false, type: "VIDEO" })}>{t("seeAll")}</button></div>
                <div className="xr-row">
                  {s.railClips.map(it => (
                    <button key={it.id} type="button" className="ck-keep-radius" aria-label={`${t("openItem")}: ${s.titleOf(it)}, ${it.creator.name}`} onClick={e => s.openTile(e.currentTarget, it)}>
                      {it.thumbnailUrl && <img src={it.thumbnailUrl} alt="" width={270} height={480} loading="lazy" decoding="async" />}
                      <ClipTilePreview item={it} label={s.titleOf(it)} whenVisible />
                      <span className="xc-time"><Icon name="play" size={14} solid /> {clock(it.fullDurationSeconds || it.durationSeconds) || t("clip")}</span>
                      <span className="xr-say"><b>{s.titleOf(it)}</b>{money(it.price.amount, it.price.currency)}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            <div ref={feed} className="xg-cols" style={{ gap }} aria-busy={s.listLoading}>
              {columns.map((ids, n) => (
                <div key={n} style={{ gap }}>{ids.map(i => (i < list.length ? card(list[i], i) : <div key={`w${i}`} className="xc-wait" style={{ height: heights[i] }} aria-hidden="true" />))}</div>
              ))}
            </div>
            <div ref={s.sentinelRef} style={{ height: 1 }} />
          </div>
        </section>

        {!f.saved && !f.q && s.creators.length > 0 && (
          <section className="xm" aria-labelledby="xp-makers">
            <div className="ln-in">
              <Title id="xp-makers" text={c.makers} />
              <ul data-few={s.creators.length < 3 || undefined}>
                {s.creators.slice(0, 12).map(m => (
                  <li key={m.id}>
                    <Link href={profileHref(m.id)}>
                      <span className="xm-fan" aria-hidden="true">{m.rows.filter(r => r.thumbnailUrl).slice(0, 5).map((r, i, all) => <img key={r.id} src={r.thumbnailUrl!} alt="" loading="lazy" style={{ "--n": i - (all.length - 1) / 2 } as CSSProperties} />)}</span>
                      <b>{m.name}</b><span>{t("itemsCount", { n: m.rows.length })}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {(s.done || s.failed) && (
          <>
            <section className="xe ln-dots" aria-labelledby="xp-how"><div className="ln-in"><Title id="xp-how" text={c.how} /><Notes list={c.notes} /><p className="ln-after"><Link href="/explore/license">{t("viewLicence")}</Link></p></div></section>
            <section className="xz" aria-labelledby="xp-sell"><div className="ln-in"><Title id="xp-sell" text={c.sell} /><p>{c.sellLine}</p><Link className="ln-btn ln-btn-pink" href="/user/auth/signup?userType=Photographer">{c.sellGo}</Link></div></section>
          </>
        )}

        <div className="xt">
          {s.toast && !s.drawer && <p role="status" key={s.toast.key}><span>{s.toast.text}</span>{s.toast.id && <button type="button" onClick={() => { s.removeFromCart(s.toast!.id); s.setToast(null); }}>{t("undo")}</button>}</p>}
          {s.cart.length > 0 && !s.drawer && !s.showPay && !s.openItem && (
            <button type="button" className="xt-bag" onClick={() => s.setDrawer(true)}>
              <span className="xt-pics" aria-hidden="true">{s.cart.slice(-3).map(x => x.thumbnailUrl && <img key={x.id} src={x.thumbnailUrl} alt="" />)}</span>
              <span><b>{c.inBasket(s.cart.length)}</b>{s.cartTotal}</span><i>{c.open}</i>
            </button>
          )}
        </div>

        {s.openItem && (
          <Look item={s.openItem} list={list} title={s.titleOf(s.openItem)} t={t} c={c} currency={f.cur} onClose={s.closeViewer} onStep={s.step} onShow={id => s.showItem(id, true)}
            inCart={s.inCart(s.openItem.id)} onCart={() => s.toggleCart(s.openItem!)} onBuy={() => { if (!s.inCart(s.openItem!.id)) s.toggleCart(s.openItem!); s.closeViewer(); s.setDrawer(true); }}
            saved={s.saves.includes(s.openItem.id)} onSave={() => s.toggleSave(s.openItem!.id)} onOpen={s.openAny}
            owned={s.unlocked?.items.find(u => u.id === s.openItem!.id && u.playUrl) || null} onUnlock={() => s.setOwnOpen(true)} />
        )}
        {finding && <Finder s={s} t={t} c={c} covers={walls} onClose={() => setFinding(false)} onChosen={() => setTimeout(toShop, 40)} />}
        {s.filtersOpen && <Filters s={s} t={t} c={c} />}
        {s.drawer && <Basket s={s} t={t} c={c} />}
        {s.ownOpen && <Bought s={s} t={t} c={c} />}
      </main>
      {(s.done || s.failed || f.saved) && <Footer />}

      {/* Its own words are English only: the site's word by word translator would mix two languages inside one sentence about money. */}
      {s.showPay && s.payItems.length > 0 && (
        <div data-no-translate=""><XentriPayModal
          isOpen={s.showPay} onClose={() => s.setShowPay(false)} onSuccess={s.onPaid}
          paymentType="multi_album_purchase" amount={s.payAmount} currencyCode={s.payCurrency} currencyId={s.payCurrency}
          multiAlbumItems={s.payItems} viewerEmail={s.email} showDonationPrompt darkMode={night} title="Connekyt Explore"
          subtitle={t("payingFor", { n: s.payItems.reduce((a, g) => a + g.photoIds.length, 0) })}
        /></div>
      )}
      {s.refid && <PurchaseSuccessModal night={night} refid={s.refid} email={s.email} items={s.bought.map(b => ({ imageId: b.id, fileUrl: b.thumbnailUrl || "" }))} onClose={() => { s.setRefid(null); s.setBought([]); }} />}
    </>
  );
}
