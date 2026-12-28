'use client';
import { useState, type ReactNode } from 'react';
import type { GiftCatalogItem } from '@/lib/APIs/public';
import type { PhoneValue } from '../phone/InternationalPhoneInput';
import type { ChooserMethod } from './PaymentMethodChooser';
import PayWindow, { type PayFace } from './PayWindow';
import { usePayCopy } from './payCopy';

export type GiftStep = 'form' | 'processing' | 'success' | 'failed' | 'unconfirmed';
const FACES: Record<GiftStep, PayFace> = { form: 'method', processing: 'processing', success: 'success', failed: 'declined', unconfirmed: 'unknown' };
const figure = (code: string, n: number) => (code === 'USD' ? `$${n.toLocaleString('en-US')}` : `${code} ${n.toLocaleString('en-US')}`);

/**
 * A gift for somebody who is live: first the gift, then the same window every other payment uses. It only draws; what is sent, asked and
 * waited for stays on the live page. A gift of the catalogue is always charged as its exact price in dollars, a typed amount in the
 * currency it was typed in, so that currency cannot be changed any more once the person goes on to pay.
 */
export default function GiftPay(p: {
  to?: string; step: GiftStep; gifts: GiftCatalogItem[]; loading: boolean; lost: boolean; onAgain: () => void; gift: GiftCatalogItem | null; onGift: (g: GiftCatalogItem) => void; amount: string; onAmount: (v: string) => void; words: string; onWords: (v: string) => void;
  currency: string; onCurrency: (c: string) => void; /** A price in dollars in the chosen currency, or null while no rate is known. */ local: (usd: number) => number | null; donation: number;
  country: string | null; onCountry: (iso2: string) => void; momoMissing: boolean; methods: ChooserMethod[]; method: string | null; onMethod: (id: string | null) => void; onPhone: (v: PhoneValue | null) => void; phoneEnd: string;
  error: string | null; ready: boolean; loadingPay: boolean; onPay: () => void; onRetry: () => void; onClose: () => void; /** Go on watching while the answer is awaited. */ onHide: () => void; cardUrl: string | null; children?: ReactNode;
}) {
  const c = usePayCopy(), g = c.send, [paying, setPaying] = useState(false), [tab, setTab] = useState<'POPULAR' | 'PREMIUM'>('POPULAR'), [picking, setPicking] = useState(false);
  const typed = parseInt(p.amount) || 0, dollars = p.gift?.amountUsd ?? 0, near = p.gift && p.currency !== 'USD' ? p.local(dollars) : null;
  const price = p.gift ? (near === null ? figure('USD', dollars) : figure(p.currency, near)) : figure(p.currency, typed);
  const sum = !p.donation ? price : p.gift && near === null && p.currency !== 'USD' ? `${price} + ${figure(p.currency, p.donation)}` : figure(p.gift && near === null ? 'USD' : p.currency, (p.gift ? near ?? dollars : typed) + p.donation);
  const shelf = p.gifts.filter((x) => (x.tier === 'PREMIUM') === (tab === 'PREMIUM')).sort((a, b) => a.sortOrder - b.sortOrder), chosen = !!p.gift || typed > 0;

  const shop = (
    <form onSubmit={(e) => { e.preventDefault(); if (chosen) setPaying(true); }}>
      <h3 tabIndex={-1}>{g.pick}</h3>
      {p.loading ? <i className="pay-wait" role="status" aria-label={g.loading} /> : p.lost ? <p className="pay-tip" role="alert">{g.lost} <button type="button" className="ln-text" onClick={p.onAgain}>{g.retry}</button></p> : p.gifts.length > 0 && (
        <>
          {p.gifts.some((x) => x.tier === 'PREMIUM') && <p className="pay-tabs">{(['POPULAR', 'PREMIUM'] as const).map((t) => <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>{t === 'POPULAR' ? g.popular : g.premium}</button>)}</p>}
          <div className="pay-shelf" role="radiogroup" aria-label={g.pick}>
            {shelf.map((x) => { const n = p.currency === 'USD' ? null : p.local(x.amountUsd); return <label key={x.code}><input type="radio" name="pay-gift" checked={p.gift?.code === x.code} onChange={() => p.onGift(x)} /><i aria-hidden="true">{x.emoji}</i><b>{x.name}</b><span>{n === null ? figure('USD', x.amountUsd) : figure(p.currency, n)}</span></label>; })}
          </div>
        </>
      )}
      <label className="pay-line"><b>{g.own(p.currency)}</b><input inputMode="numeric" autoComplete="off" data-cap="off" value={typed ? typed.toLocaleString('en-US') : ''} placeholder="0" onChange={(e) => p.onAmount(e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 9))} /></label>
      <label className="pay-line"><b>{g.words}</b><textarea rows={2} maxLength={300} data-cap="sentence" value={p.words} placeholder={g.wordsHint} onChange={(e) => p.onWords(e.target.value)} /></label>
      <button type="submit" className="ln-btn ln-btn-pink pay-go" disabled={!chosen}>{chosen ? c.goOn(price) : g.pick}</button>
    </form>
  );
  return (
    <PayWindow
      face={FACES[p.step]} night title={c.titles.streaming} subtitle={p.to ? g.to(p.to) : undefined} money={chosen || p.donation ? sum : figure(p.currency, 0)} parts={p.donation ? [{ label: c.gift, money: price }, { label: c.donation, money: figure(p.currency, p.donation) }] : []}
      listedNote={near !== null ? c.listed('USD', figure('USD', dollars), figure(p.currency, near)) : null} currency={p.currency} onCurrency={paying && !p.gift ? undefined : p.onCurrency} held={false}
      ahead={p.step === 'form' && !paying ? shop : undefined} onBack={() => setPaying(false)} emblem={p.gift?.emoji ?? '🎁'} say={p.step === 'success' ? { title: g.sent, line: g.sentLine(p.to) } : undefined} meanwhile={{ label: g.watch, go: p.onHide }}
      country={p.country} onCountry={(iso2) => { p.onCountry(iso2); p.onMethod(null); }} picking={picking} setPicking={setPicking} momoMissing={p.momoMissing} methods={p.methods} method={p.method} onMethod={p.onMethod} onPhone={p.onPhone} phoneEnd={p.phoneEnd} geo={{ blocked: false, cardOnly: false }}
      error={p.error} ready={p.ready} loading={p.loadingPay} asksMore onPay={p.onPay} onRetry={() => { setPaying(true); p.onRetry(); }} onClose={p.onClose} refid={null} cardUrl={p.cardUrl}
    >{p.children}</PayWindow>
  );
}
