"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { useTranslations } from "next-intl";
import Dialog from "../components/Dialog";
import type { ExploreCopy } from "./copy";
import { fetchFeed, money, type ExploreItem } from "./exploreApi";
import { cardTitles } from "./exploreTitles";
import Icon from "./Icon";
import type { Shop } from "./useExplore";

const KEY = "connekyt:explore:searched:v1", SHOWN = 8;
/** "Architecture", "ARCHITECTURE" and "architécture" are one word to somebody who is looking for it. */
export const plainly = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const read = (): string[] => { try { const v = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(v) ? v.filter(x => typeof x === "string").slice(0, 5) : []; } catch { return []; } };
const write = (v: string[]) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode: nothing is remembered */ } };

/**
 * The search window. Before a word is typed it shows what there is: earlier searches, the kinds of photos and the creators. While somebody
 * types it shows the photos themselves. The shop behind it stays as it was until a choice is made here.
 */
export default function Finder({ s, t, c, covers, onClose, onChosen }: {
  s: Shop; t: ReturnType<typeof useTranslations>; c: ExploreCopy; /** Photos to show a kind or a creator with. */ covers: ExploreItem[]; onClose: () => void; /** The shop below has changed: go and see. */ onChosen: () => void;
}) {
  const [q, setQ] = useState(s.f.q), [past, setPast] = useState<string[]>([]);
  const [got, setGot] = useState<{ q: string; items: ExploreItem[]; more: boolean; failed?: boolean } | null>(null);
  const known = useRef(new Map<string, { items: ExploreItem[]; more: boolean }>()), room = useRef<HTMLFormElement>(null);
  const word = q.trim(), cur = s.f.cur;
  useEffect(() => { setPast(read()); }, []);

  useEffect(() => {
    if (!word) return;
    const had = known.current.get(word);
    if (had) { setGot({ q: word, ...had }); return; }
    const ctl = new AbortController();
    const wait = setTimeout(() => {
      fetchFeed({ q: word, currency: cur, size: 24 }, ctl.signal)
        .then(p => { const r = { items: p.items, more: !!p.nextCursor }; known.current.set(word, r); setGot({ q: word, ...r }); })
        .catch(e => { if ((e as Error).name !== "AbortError") setGot({ q: word, items: [], more: false, failed: true }); });
    }, 200);
    return () => { clearTimeout(wait); ctl.abort(); };
  }, [word, cur]);

  const kinds = useMemo(() => (s.facets?.categories ?? []).map(k => ({ id: k.name, name: c.kinds[k.name] ?? k.label, also: k.label, count: k.count, pic: covers.find(i => i.category === k.name)?.thumbnailUrl })), [s.facets, c, covers]);
  const makers = useMemo(() => {
    const by = new Map<string, { id: string; name: string; count: number; pic: string | null }>();
    for (const i of covers) { const m = by.get(i.creator.id); if (m) m.count++; else by.set(i.creator.id, { id: i.creator.id, name: i.creator.name, count: 1, pic: i.thumbnailUrl }); }
    return [...by.values()];
  }, [covers]);

  const like = plainly(word), fits = (...n: string[]) => n.some(x => plainly(x).includes(like));
  const kindsNow = word ? kinds.filter(k => fits(k.name, k.also)) : kinds, makersNow = word ? makers.filter(m => fits(m.name)) : makers;
  const fresh = !!word && got?.q === word, items = fresh ? got!.items : [], count = `${items.length}${fresh && got!.more ? "+" : ""}`;
  const names = useMemo(() => cardTitles(items, i => (i.mediaType === "VIDEO" ? t("clip") : t("photo"))), [items, t]);

  const remember = (w: string) => { if (w) write([w, ...read().filter(x => plainly(x) !== plainly(w))].slice(0, 5)); };
  // What was found here was looked for in the whole shop, so the earlier filters go.
  const go = (to: { q?: string; category?: string }) => {
    remember(to.q ?? "");
    s.setQLive(to.q ?? "");
    s.patch({ q: "", category: "", type: "", tag: "", min: "", max: "", saved: false, ...to });
    onClose();
    onChosen();
  };
  const submit = () => {
    if (!word) return go({});
    // The server looks in names, creators and tags. Somebody who types the name of a kind means the kind.
    const kind = kinds.find(k => [k.name, k.also].some(x => plainly(x) === like));
    go(kind && !items.length ? { category: kind.id } : { q: word });
  };
  const arrows = (e: React.KeyboardEvent) => {
    if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
    const all = [...(room.current?.querySelectorAll<HTMLElement>("input, [data-hit]") ?? [])], at = all.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return;
    e.preventDefault();
    all[Math.min(all.length - 1, Math.max(0, at + (e.key === "ArrowDown" ? 1 : -1)))].focus();
  };

  const offer = (
    <>
      {kindsNow.length > 0 && (
        <section><h3>{c.kindsHead}</h3><div className="xq-kinds">{kindsNow.slice(0, 8).map(k => (
          <button key={k.id} type="button" data-hit="" className="ck-keep-radius" onClick={() => go({ category: k.id })}>{k.pic && <img src={k.pic} alt="" />}<span><b>{k.name}</b> {k.count}</span></button>
        ))}</div></section>
      )}
      {makersNow.length > 0 && (
        <section><h3>{c.makersHead}</h3><div className="xq-makers">{makersNow.slice(0, 6).map(m => (
          <button key={m.id} type="button" data-hit="" onClick={() => go({ q: m.name })}>{m.pic && <img src={m.pic} alt="" />}<b>{m.name}</b></button>
        ))}</div></section>
      )}
    </>
  );

  return (
    <Dialog labelledBy="xq-t" onClose={onClose} closeLabel={t("close")} top>
      <form ref={room} className="xq" role="search" onKeyDown={arrows} onSubmit={e => { e.preventDefault(); submit(); }}>
        <h2 id="xq-t" className="ln-hear">{c.find}</h2>
        <div className="xq-top">
          <Icon name="search" size={24} />
          <input autoFocus type="text" value={q} onChange={e => setQ(e.target.value)} aria-label={t("searchPlaceholder")} placeholder={c.findHint} enterKeyHint="search" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={80} />
          {q && <button type="button" onClick={() => { setQ(""); room.current?.querySelector("input")?.focus(); }}>{c.wipe}</button>}
        </div>
        <div className="xq-room">
          {!word && past.length > 0 && (
            <section><h3>{c.past}<button type="button" onClick={() => { write([]); setPast([]); room.current?.querySelector("input")?.focus(); }}>{c.forget}</button></h3>
              <div className="ln-chips">{past.map(p => <button key={p} type="button" data-hit="" className="ln-chip" onClick={() => go({ q: p })}>{p}</button>)}</div></section>
          )}
          {word && (
            <section aria-busy={!fresh}>
              <h3 role="status">{!fresh ? c.looking : got!.failed ? t("errorTitle") : items.length ? c.hits(count) : c.nothing(word)}</h3>
              {fresh && !items.length && <p>{got!.failed ? t("errorBody") : c.nothingLine}</p>}
              {(!fresh || items.length > 0) && (
                <div className="xq-pics">
                  {!fresh && Array.from({ length: 4 }, (_, i) => <i key={i} className="xc-wait" aria-hidden="true" />)}
                  {items.slice(0, SHOWN).map(i => (
                    <button key={i.id} type="button" data-hit="" className="ck-keep-radius" onClick={() => { remember(word); onClose(); s.openTile(null, i); }}>
                      <span>{i.thumbnailUrl && <img src={i.thumbnailUrl} alt="" />}{i.mediaType === "VIDEO" && <Icon name="play" size={20} solid />}</span>
                      <b>{names.get(i.id) || i.title}</b><small>{money(i.price.amount, i.price.currency)}</small>
                    </button>
                  ))}
                </div>
              )}
              {items.length > 0 && <button type="submit" data-hit="" className="ln-btn ln-btn-pink xq-all">{c.showAll(count)}</button>}
            </section>
          )}
          {word && fresh && !items.length && !kindsNow.length && !makersNow.length
            ? <section><h3>{c.kindsHead}</h3><div className="ln-chips">{kinds.map(k => <button key={k.id} type="button" data-hit="" className="ln-chip" onClick={() => go({ category: k.id })}>{k.name}</button>)}</div></section>
            : offer}
        </div>
      </form>
    </Dialog>
  );
}
