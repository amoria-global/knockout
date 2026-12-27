"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import type { useTranslations } from "next-intl";
import { Arrow } from "../find-photos/Stage";
import ClipPlayer from "./ClipPlayer";
import type { ExploreCopy } from "./copy";
import { clock, fetchFeed, fetchItem, money, type ExploreItem, type UnlockedItem } from "./exploreApi";
import { originalSpec, shortAlbum } from "./exploreTitles";
import Icon from "./Icon";

/**
 * One photo or clip with the lights down. A photo can also be hung on a wall, framed, to see how it would live at home. The size shown is
 * the ORIGINAL file's (item.original), never the preview's.
 */
export default function Look({ item, list, title, t, c, currency, onClose, onStep, onShow, inCart, onCart, onBuy, saved, onSave, onOpen, owned, onUnlock }: {
  item: ExploreItem; list: ExploreItem[]; title: string; t: ReturnType<typeof useTranslations>; c: ExploreCopy; currency: string; onClose: () => void;
  onStep: (d: number) => void; onShow: (id: string) => void; inCart: boolean; onCart: () => void; onBuy: () => void; saved: boolean; onSave: () => void; onOpen: (it: ExploreItem) => void;
  owned?: UnlockedItem | null; onUnlock: () => void;
}) {
  const video = item.mediaType === "VIDEO", at = list.findIndex(i => i.id === item.id), price = money(item.price.amount, item.price.currency);
  const [local, setLocal] = useState(""), [more, setMore] = useState<ExploreItem[]>([]), [wall, setWall] = useState(false), [copied, setCopied] = useState(false);
  const box = useRef<HTMLDivElement>(null), strip = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), touch = useRef<number | null>(null);
  const spec = originalSpec(item), ratio = item.aspectRatio || (item.width && item.height ? item.width / item.height : 0.8);

  const share = () => {
    const url = `${window.location.origin}/explore/${item.id}`;
    if (navigator.share) void navigator.share({ title, url }).catch(() => { /* cancelled */ });
    else void navigator.clipboard?.writeText(url).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2500); }).catch(() => { /* blocked */ });
  };

  // The room: the page under it holds still, Tab stays inside. Closing gives the focus back (useExplore.closeViewer).
  useEffect(() => {
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.focus();
    const tab = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !box.current || document.querySelector(".dg")) return;
      const all = [...box.current.querySelectorAll<HTMLElement>("a[href], button:not(:disabled), input")].filter(x => x.offsetParent !== null), first = all[0], last = all[all.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", tab);
    return () => { document.removeEventListener("keydown", tab); document.body.style.overflow = was; };
  }, []);
  useEffect(() => {
    const s = strip.current, el = s?.querySelector<HTMLElement>("[aria-current]");
    if (s && el) s.scrollTo({ left: el.offsetLeft - s.clientWidth / 2 + el.clientWidth / 2, behavior: "smooth" });
  }, [item.id]);
  // The same price in a second currency, so "USD 5.00" reads with "≈ RWF 6,500".
  useEffect(() => {
    let live = true;
    setLocal("");
    fetchItem(item.id, item.price.currency === "RWF" ? "USD" : "RWF").then(o => { if (live && o.price.amount != null) setLocal(money(o.price.amount, o.price.currency)); }).catch(() => { /* optional line */ });
    return () => { live = false; };
  }, [item.id, item.price.currency]);
  useEffect(() => {
    let live = true;
    setMore([]);
    fetchFeed({ category: item.category || "", currency, size: 12 }).then(p => { if (live) setMore(p.items.filter(i => i.id !== item.id).slice(0, 4)); }).catch(() => { /* optional row */ });
    return () => { live = false; };
  }, [item.id, item.category, currency]);

  const sub = [(item.category && c.kinds[item.category]) || item.categoryLabel, item.album && item.album.count > 1 ? t("albumLine", { name: shortAlbum(item.album.title), pos: item.album.position, count: item.album.count }) : ""].filter(Boolean).join(" · ");
  const facts: [string, string][] = [];
  if (video) facts.push([t("fullClip"), [item.fullDurationSeconds || item.durationSeconds ? clock(item.fullDurationSeconds || item.durationSeconds) : "", spec?.dims].filter(Boolean).join(" · ") || t("clip")]);
  if (video && !owned) facts.push([t("preview"), t("previewSpec", { s: item.previewSeconds || item.previewClipSeconds || 10 })]);
  if (!video && spec) facts.push([t("original"), [spec.dims, spec.mp, spec.format].filter(Boolean).join(" · ")]);
  facts.push([t("license"), t("licenseName")]);
  // A long list shows the part around this photo; the arrows go on from there.
  const from = Math.max(0, at - 20), near = at < 0 ? [] : list.slice(from, at + 21);

  return (
    <div ref={box} className="fv xv" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} onContextMenu={e => e.preventDefault()}
      onTouchStart={e => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={e => { const x = touch.current; touch.current = null; if (x == null || strip.current?.contains(e.target as Node) || (e.target as HTMLElement).closest("input, .fv-side")) return; const by = e.changedTouches[0].clientX - x; if (Math.abs(by) > 48) onStep(by < 0 ? 1 : -1); }}>
      <div className="fv-room" ref={stage} data-wall={(wall && !video) || undefined} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
        {video && item.previewVideoUrl ? (
          <div className="xv-clip" key={item.id}>
            <ClipPlayer item={item} title={title} t={t} owned={owned} buyLabel={t("buyFullPrice", { price })} inCart={inCart} showBuy onBuy={onBuy} onCart={onCart} onUnlock={onUnlock} />
          </div>
        ) : wall ? (
          <figure key="wall" className="xv-wall" style={{ "--r": 1.29 } as CSSProperties}>
            <img src="/explore/room.webp" alt="" width={1290} height={1000} draggable={false} />
            <span className="xv-frame" style={{ "--art": ratio } as CSSProperties}><img src={item.previewUrl || item.thumbnailUrl || undefined} alt={c.onWall(title)} draggable={false} /></span>
          </figure>
        ) : (
          <figure key={item.id} style={{ "--r": ratio } as CSSProperties}>
            <img src={item.previewUrl || item.thumbnailUrl || undefined} alt={title} draggable={false} srcSet={item.srcset?.["640"] && item.srcset?.["1600"] ? `${item.srcset["640"]} 640w, ${item.srcset["1600"]} 1600w` : undefined} sizes="(min-width: 1024px) 60vw, 100vw" />
          </figure>
        )}
        {[list[at - 1], list[at + 1]].filter(x => x?.previewUrl).map(x => <img key={x.id} src={x.previewUrl!} alt="" hidden />)}
        {at > 0 && <button type="button" className="fv-go" data-back="" aria-label={t("previous")} onClick={() => onStep(-1)}><Arrow back /></button>}
        {at >= 0 && at < list.length - 1 && <button type="button" className="fv-go" aria-label={t("next")} onClick={() => onStep(1)}><Arrow /></button>}
        {!video && (
          <div className="xv-tools">
            <button type="button" aria-pressed={wall} onClick={() => setWall(!wall)}><Icon name="wall" size={18} />{wall ? c.photo : c.wall}</button>
            <button type="button" aria-label={t("fullScreen")} onClick={() => { void stage.current?.requestFullscreen?.().catch(() => { /* not allowed */ }); }}><Icon name="expand" size={18} /></button>
          </div>
        )}
      </div>

      <div className="fv-side">
        <p className="fv-who"><Link href={`/user/photographers/view-profile?id=${encodeURIComponent(item.creator.id)}`}>{item.creator.name}</Link>{at >= 0 && <span role="status">{at + 1} / {list.length}</span>}</p>
        <div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>
        <p className="xv-price"><b>{price}</b>{local && <span>{t("approx", { amount: local })}</span>}</p>
        <div className="fv-acts">
          {owned ? <a className="ln-btn ln-btn-pink" href={owned.downloadUrl} download>{t("downloadOriginal")}</a> : <button type="button" className="ln-btn ln-btn-pink" onClick={onBuy}>{video ? t("buyFull") : t("buyNow")}</button>}
          <button type="button" className="ln-btn fv-pick" aria-pressed={inCart} onClick={onCart}>{inCart ? t("inCartChip") : t("addToCart")}</button>
        </div>
        <div className="xv-small">
          <button type="button" aria-pressed={saved} onClick={onSave}><Icon name="heart" size={19} solid={saved} />{saved ? t("saved") : t("save")}</button>
          <button type="button" onClick={share}><Icon name="share" size={19} /><span role="status">{copied ? t("linkCopied") : t("share")}</span></button>
          {video && !owned && <button type="button" onClick={onUnlock}><Icon name="key" size={19} />{t("alreadyBoughtQ")}</button>}
        </div>
        <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <p className="fv-note">{t("licenceLine")} <Link href="/explore/license">{t("viewLicence")}</Link></p>
        {more.length > 0 && (
          <div className="xv-more"><h3>{t("moreLikeThis")}</h3><div>{more.map(m => <button key={m.id} type="button" className="ck-keep-radius" onClick={() => onOpen(m)} aria-label={`${t("openItem")}: ${m.title || m.creator.name}`}>{m.thumbnailUrl && <img src={m.thumbnailUrl} alt="" loading="lazy" />}</button>)}</div></div>
        )}
      </div>

      {near.length > 1 && (
        <div ref={strip} className="fv-strip">
          {near.map((x, i) => <button key={x.id} type="button" className="ck-keep-radius" aria-label={`${from + i + 1} / ${list.length}`} aria-current={x.id === item.id || undefined} onClick={() => onShow(x.id)}>{x.thumbnailUrl && <img src={x.thumbnailUrl} alt="" loading="lazy" draggable={false} />}</button>)}
        </div>
      )}
      <button type="button" className="fv-x" onClick={onClose} aria-label={t("close")}><Icon name="close" size={22} /></button>
    </div>
  );
}
