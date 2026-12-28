'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import type { GiftCatalogItem } from '@/lib/APIs/public';
import { usePayCopy } from '../payments/payCopy';
import { useWindow } from '../payments/useWindow';
import '../sizes.css';
import '../../styles/base.css';
import '../payments/pay.css';
import { artOf, giftName } from './gifts';
import { Act, tint } from './GiftShow';
import { money, useGiftWords } from './words';
import './gifts.css';

const SEE_IN = ['RWF', 'USD', 'EUR', 'KES', 'UGX', 'TZS'];
/**
 * Where a gift is chosen: a tray from the lower edge, so that the stream stays in sight above it. A touch on a gift plays its show there,
 * only for the person choosing. Paying comes after, in the window every payment uses.
 */
export default function GiftTray(p: {
  to?: string; gifts: GiftCatalogItem[]; loading: boolean; lost: boolean; onAgain: () => void; gift: GiftCatalogItem | null; onGift: (g: GiftCatalogItem) => void; amount: string; onAmount: (v: string) => void; words: string; onWords: (v: string) => void;
  currency: string; onCurrency: (c: string) => void; local: (usd: number) => number | null; onNext: () => void; onClose: () => void;
}) {
  const { w, locale } = useGiftWords(), c = usePayCopy(), box = useRef<HTMLDivElement>(null), own = useRef<HTMLInputElement>(null), [free, setFree] = useState(!!p.amount), [turn, setTurn] = useState(0), [low, setLow] = useState(0);
  useWindow(box, p.onClose);
  useEffect(() => { const el = box.current; if (!el) return; const read = () => setLow(el.offsetHeight); read(); if (typeof ResizeObserver === 'undefined') return; const o = new ResizeObserver(read); o.observe(el); return () => o.disconnect(); }, []);
  const price = (usd: number) => { const n = p.currency === 'USD' ? null : p.local(usd); return n === null ? money('USD', usd) : money(p.currency, n); };
  const typed = parseInt(p.amount) || 0, ready = free ? typed > 0 : !!p.gift, code = free ? 'GIFT' : p.gift?.code ?? null, again = () => setTurn((n) => n + 1);
  const label = free ? (typed ? w.send(giftName(null, undefined, locale), money(p.currency, typed)) : w.any) : p.gift ? w.send(giftName(p.gift.code, p.gift.name, locale), price(p.gift.amountUsd)) : w.scale;
  const tile = (key: string, art: string | null, name: string, cost: string, on: boolean, i: number, pick: () => void) => (
    <label key={key} style={{ ...tint(art), '--i': i } as CSSProperties} data-on={on || undefined}>
      {/* A second touch on the same gift plays it again, which a radio button alone would not tell. */}
      <input type="radio" name="live-gift" checked={on} onChange={() => { pick(); again(); }} onClick={() => { if (on) again(); }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={artOf(art)} alt="" /><b>{name}</b><span>{cost}</span>
    </label>
  );
  return createPortal(
    <div className="ln lg-tray" data-no-translate="" style={tint(code)} onMouseDown={(e) => { if (e.target === e.currentTarget) p.onClose(); }}>
      {code && low > 0 && <Act key={`${code}${turn}`} code={code} share={0.6} most={250} low={low} />}
      <div ref={box} className="lg-sheet" role="dialog" aria-modal="true" aria-label={w.tray(p.to)} tabIndex={-1}>
        <header>
          <h2>{w.tray(p.to)}</h2>
          <label><span className="pay-only">{c.seeIn}</span><select data-money="" value={p.currency} onChange={(e) => p.onCurrency(e.target.value)}>{[...new Set([...SEE_IN, p.currency])].map((x) => <option key={x} value={x}>{x}</option>)}</select></label>
          <button type="button" className="lg-x" onClick={p.onClose} aria-label={c.close}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
        </header>
        <form onSubmit={(e) => { e.preventDefault(); if (ready) p.onNext(); }}>
          {p.loading ? <i className="pay-wait" role="status" aria-label={c.send.loading} /> : (
            <div className="lg-grid" role="radiogroup" aria-label={w.choose}>
              {[...p.gifts].sort((a, b) => a.sortOrder - b.sortOrder).map((g, i) => tile(g.code, g.code, giftName(g.code, g.name, locale), price(g.amountUsd), !free && p.gift?.code === g.code, i, () => { setFree(false); p.onGift(g); }))}
              {tile('own', null, w.any, p.currency, free, p.gifts.length, () => { setFree(true); window.setTimeout(() => own.current?.focus({ preventScroll: true }), 60); })}
            </div>
          )}
          {p.lost && <p className="lg-lost" role="alert">{c.send.lost} <button type="button" className="ln-text" onClick={p.onAgain}>{c.send.retry}</button></p>}
          <div className="lg-foot">
            {free && <label className="lg-own"><span>{p.currency}</span><input ref={own} inputMode="numeric" autoComplete="off" data-cap="off" aria-label={c.send.own(p.currency)} value={typed ? typed.toLocaleString('en-US') : ''} placeholder="0" onChange={(e) => p.onAmount(e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 9))} /></label>}
            <input className="lg-words" maxLength={300} data-cap="sentence" value={p.words} placeholder={w.words} aria-label={w.words} onChange={(e) => p.onWords(e.target.value)} />
            <button type="submit" className="ln-btn ln-btn-pink lg-send" disabled={!ready}>{label}</button>
          </div>
        </form>
      </div>
    </div>, document.fullscreenElement ?? document.body);
}
