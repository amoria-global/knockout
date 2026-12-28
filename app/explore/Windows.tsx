"use client";

import Link from "next/link";
import type { useTranslations } from "next-intl";
import Dialog from "../components/Dialog";
import Title from "../landing/Title";
import type { ExploreCopy } from "./copy";
import { money } from "./exploreApi";
import Icon from "./Icon";
import { CURRENCIES, DEFAULTS, type Shop } from "./useExplore";

type Props = { s: Shop; t: ReturnType<typeof useTranslations>; c: ExploreCopy };

/** What is chosen, what it costs together, and where it should be sent. */
export function Basket({ s, t, c }: Props) {
  const n = s.cart.length;
  return (
    <Dialog side labelledBy="xw-cart" onClose={() => s.setDrawer(false)} closeLabel={t("close")}>
      <Title id="xw-cart" text={c.basket} />
      {s.removedNote > 0 && <p role="status" className="wrong">{t("unavailableRemoved", { n: s.removedNote })}</p>}
      {n === 0 ? (
        <div className="xw-none">
          <p>{t("cartEmpty")}</p>
          <button type="button" className="ln-btn ln-btn-line" onClick={() => s.setDrawer(false)}>{t("browseExplore")}</button>
          {s.suggest.length > 0 && <button type="button" className="ln-btn ln-btn-pink" onClick={() => s.addMany(s.suggest)}>{t("addSaved")}</button>}
        </div>
      ) : (
        <>
          <ul className="xw-lines">
            {s.cart.map(x => {
              const line = s.quote?.lines.find(l => l.id === x.id);
              return (
                <li key={x.id}>
                  {x.thumbnailUrl ? <img src={x.thumbnailUrl} alt="" width={60} height={72} /> : <span />}
                  <div><b>{x.title || (x.mediaType === "VIDEO" ? t("clip") : t("photo"))}</b><span>{x.mediaType === "VIDEO" ? t("clip") : t("photo")}{line ? ` · ${money(line.price, s.quote!.currency || s.f.cur)}` : ""}</span></div>
                  <button type="button" aria-label={`${t("removeFromCart")}: ${x.title || t("photo")}`} onClick={() => s.removeFromCart(x.id)}><Icon name="trash" /></button>
                </li>
              );
            })}
          </ul>
          <p className="xw-row">
            {s.suggest.length > 0 && <button type="button" className="ln-text" onClick={() => s.addMany(s.suggest)}>{t("savedSuggest", { n: s.suggest.length })}. {t("addWord")}</button>}
            <button type="button" className="ln-text" onClick={() => s.setCartTo([])}>{t("clearCart")}</button>
          </p>
          <form className="xw-pay" noValidate onSubmit={e => { e.preventDefault(); void s.startCheckout(); }}>
            <p className="xw-total"><span>{t("total")}</span><b role="status">{s.quoteBusy || !s.quote ? "…" : money(s.quote.total, s.quote.currency || s.f.cur)}</b></p>
            <label className="fld">{t("emailHint")}<input type="email" inputMode="email" autoComplete="email" value={s.email} aria-invalid={s.emailError} placeholder="you@example.com" onChange={e => { s.setEmail(e.target.value); s.setEmailError(false); }} /></label>
            {s.emailError && <p role="alert" className="wrong">{t("emailInvalid")}</p>}
            <button type="submit" className="ln-btn ln-btn-pink" disabled={s.quoteBusy || !s.quote}>{t("continuePay")}</button>
            <p className="ln-fine">{t("licenceLine")} <Link href="/explore/license">{t("viewLicence")}</Link></p>
          </form>
        </>
      )}
    </Dialog>
  );
}

/** The filters that do not fit in the bar. Nothing changes before "apply". */
export function Filters({ s, t, c }: Props) {
  const d = s.draft, set = s.setDraft, close = () => s.setFiltersOpen(false);
  const pick = <V extends string>(rows: readonly (readonly [V, string])[], now: V, on: (v: V) => void) => <div className="ln-chips">{rows.map(([v, l]) => <button key={v} type="button" className="ln-chip" aria-pressed={now === v} onClick={() => on(v)}>{l}</button>)}</div>;
  return (
    <Dialog side labelledBy="xw-filters" onClose={close} closeLabel={t("close")}>
      <h2 id="xw-filters">{t("filtersTitle")}</h2>
      <form className="xw-filters" onSubmit={e => { e.preventDefault(); s.setF({ ...d }); close(); }}>
        <fieldset><legend>{t("type")}</legend>{pick([["", t("all")], ["PHOTO", t("photos")], ["VIDEO", t("clips")]] as const, d.type, v => set({ ...d, type: v }))}</fieldset>
        {!!s.facets?.categories.length && <fieldset><legend>{t("allCategories")}</legend>{pick([["", t("all")], ...s.facets.categories.map(x => [x.name, `${c.kinds[x.name] ?? x.label} ${x.count}`] as const)], d.category, v => set({ ...d, category: v }))}</fieldset>}
        <fieldset><legend>{t("currency")}</legend>{pick(CURRENCIES.map(x => [x, x] as const), d.cur, v => set({ ...d, cur: v }))}</fieldset>
        <div className="xw-two">
          <label className="fld">{t("minPrice")}, {d.cur}<input inputMode="decimal" placeholder="0" value={d.min} onChange={e => set({ ...d, min: e.target.value.replace(/[^\d.]/g, "") })} /></label>
          <label className="fld">{t("maxPrice")}, {d.cur}<input inputMode="decimal" placeholder={s.facets?.maxPrice ? String(Math.round(s.facets.maxPrice)) : "50"} value={d.max} onChange={e => set({ ...d, max: e.target.value.replace(/[^\d.]/g, "") })} /></label>
        </div>
        <fieldset><legend>{t("sortLabel")}</legend>{pick(s.sorts, d.sort, v => set({ ...d, sort: v }))}</fieldset>
        <div className="dg-acts"><button type="button" className="ln-btn ln-btn-line" onClick={() => set({ ...DEFAULTS, q: d.q, saved: d.saved, tag: d.tag })}>{t("clearAll")}</button><button type="submit" className="ln-btn ln-btn-pink">{t("apply")}</button></div>
      </form>
    </Dialog>
  );
}

/** Opening a purchase again: with the code from the receipt, or a new link by email. Both stay in sight: docs/PAYMENTS.md, rule 6. */
export function Bought({ s, t }: Props) {
  const u = s.unlocked;
  return (
    <Dialog labelledBy="xw-own" onClose={() => s.setOwnOpen(false)} busy={s.ownBusy} wide={!!u} closeLabel={t("close")}>
      <h2 id="xw-own">{t("alreadyBought")}</h2>
      {u ? (
        <>
          <ul className="xw-own">{u.items.map(x => <li key={x.id}>{x.thumbnailUrl && <img src={x.thumbnailUrl} alt="" />}<b>{x.title || (x.mediaType === "VIDEO" ? t("clip") : t("photo"))}</b><a className="ln-text" href={x.viewUrl || x.downloadUrl} download>{t("download")}</a></li>)}</ul>
          <div className="dg-acts"><a className="ln-btn ln-btn-pink" href={u.zipUrl}>{t("zip")}</a></div>
        </>
      ) : (
        <>
          <form noValidate onSubmit={e => { e.preventDefault(); if (s.code.trim().length >= 4) void s.submitCode(); }}>
            <label className="fld xw-code">{t("codeHint")}<input value={s.code} onChange={e => { s.setCode(e.target.value); s.setOwnError(""); }} placeholder="ABCD1234" autoCapitalize="characters" autoComplete="off" spellCheck={false} /></label>
            <button type="submit" className="ln-btn ln-btn-pink" disabled={s.ownBusy || s.code.trim().length < 4}>{t("unlock")}</button>
          </form>
          {s.ownError && <p role="alert" className="wrong">{s.ownError}</p>}
          <form className="xw-again" noValidate onSubmit={e => { e.preventDefault(); void s.submitRecover(); }}>
            <h3>{t("recoverTitle")}</h3>
            <label className="fld"><small>{t("recoverBody")}</small><input type="email" inputMode="email" autoComplete="email" value={s.recoverEmail} onChange={e => { s.setRecoverEmail(e.target.value); s.setOwnError(""); }} placeholder="you@example.com" aria-label="Email" /></label>
            <button type="submit" className="ln-btn ln-btn-line" disabled={s.ownBusy}>{t("sendLink")}</button>
            {s.recoverSent && <p role="status" className="ln-fine">{t("recoverSent")}</p>}
          </form>
        </>
      )}
    </Dialog>
  );
}
