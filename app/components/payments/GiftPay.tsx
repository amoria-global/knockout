'use client';
import { useState, type ReactNode } from 'react';
import type { GiftCatalogItem } from '@/lib/APIs/public';
import type { PhoneValue } from '../phone/InternationalPhoneInput';
import type { ChooserMethod } from './PaymentMethodChooser';
import PayWindow, { type PayFace } from './PayWindow';
import { artOf } from '../gifting/gifts';
import GiftTray from '../gifting/GiftTray';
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
  const c = usePayCopy(), g = c.send, [paying, setPaying] = useState(false), [picking, setPicking] = useState(false);
  const typed = parseInt(p.amount) || 0, dollars = p.gift?.amountUsd ?? 0, near = p.gift && p.currency !== 'USD' ? p.local(dollars) : null;
  const price = p.gift ? (near === null ? figure('USD', dollars) : figure(p.currency, near)) : figure(p.currency, typed);
  const sum = !p.donation ? price : p.gift && near === null && p.currency !== 'USD' ? `${price} + ${figure(p.currency, p.donation)}` : figure(p.gift && near === null ? 'USD' : p.currency, (p.gift ? near ?? dollars : typed) + p.donation);
  const chosen = !!p.gift || typed > 0;

  // First the gift, in a tray that leaves the stream in sight; then the window every payment uses.
  if (p.step === 'form' && !paying) {
    return <GiftTray to={p.to} gifts={p.gifts} loading={p.loading} lost={p.lost} onAgain={p.onAgain} gift={p.gift} onGift={p.onGift} amount={p.amount} onAmount={p.onAmount} words={p.words} onWords={p.onWords} currency={p.currency} onCurrency={p.onCurrency} local={p.local} onNext={() => setPaying(true)} onClose={p.onClose} />;
  }
  // eslint-disable-next-line @next/next/no-img-element
  const picture = <img className="pay-art" key={p.gift?.code ?? 'GIFT'} src={artOf(p.gift?.code)} alt="" />;
  return (
    <PayWindow
      face={FACES[p.step]} night title={c.titles.streaming} subtitle={p.to ? g.to(p.to) : undefined} money={chosen || p.donation ? sum : figure(p.currency, 0)} parts={p.donation ? [{ label: c.gift, money: price }, { label: c.donation, money: figure(p.currency, p.donation) }] : []}
      listedNote={near !== null ? c.listed('USD', figure('USD', dollars), figure(p.currency, near)) : null} currency={p.currency} onCurrency={paying && !p.gift ? undefined : p.onCurrency} held={false}
      onBack={() => setPaying(false)} emblem={picture} say={p.step === 'success' ? { title: g.sent, line: g.sentLine(p.to) } : undefined} meanwhile={{ label: g.watch, go: p.onHide }}
      country={p.country} onCountry={(iso2) => { p.onCountry(iso2); p.onMethod(null); }} picking={picking} setPicking={setPicking} momoMissing={p.momoMissing} methods={p.methods} method={p.method} onMethod={p.onMethod} onPhone={p.onPhone} phoneEnd={p.phoneEnd} geo={{ blocked: false, cardOnly: false }}
      error={p.error} ready={p.ready} loading={p.loadingPay} asksMore onPay={p.onPay} onRetry={() => { setPaying(true); p.onRetry(); }} onClose={p.onClose} refid={null} cardUrl={p.cardUrl}
    >{p.children}</PayWindow>
  );
}
