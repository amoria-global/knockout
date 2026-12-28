'use client';
import { useEffect, useMemo, useState } from 'react';
import type { GiftCatalogItem } from '@/lib/APIs/public';
import { artOf, giftName, topGivers, type LiveGiftEvent } from './gifts';
import { Face, tint } from './GiftShow';
import { money, useGiftWords } from './words';
import './gifts.css';

/**
 * Under the picture: who has given most, and the gifts themselves, one touch away. {@code whole} says that every gift of the stream is
 * known; when only the last messages were loaded there is no order to be honest about, so the givers are left out.
 */
export default function GiftBar({ gifts, given, whole, to, currency, local, onOpen }: { gifts: GiftCatalogItem[]; given: LiveGiftEvent[]; whole: boolean; to?: string; currency: string; local: (usd: number) => number | null; onOpen: (g: GiftCatalogItem | null) => void }) {
  const { w, locale } = useGiftWords(), top = useMemo(() => (whole ? topGivers(given) : []), [given, whole]), shelf = useMemo(() => [...gifts].sort((a, b) => a.sortOrder - b.sortOrder), [gifts]);
  if (!shelf.length) return null;
  return (
    <section className="lg-bar" aria-label={w.bar} data-no-translate="">
      <div className="lg-top">
        {top.length > 0 ? <><h2>{w.top}</h2><ol>{top.map((x, i) => <li key={x.name} data-place={i + 1}><Face name={x.name} src={x.avatar} /><span><b>{x.name}</b><small>{w.gifts(x.gifts.length)}</small></span></li>)}</ol></> : <h2 className="lg-first">{given.length ? w.bar : w.first(to)}</h2>}
        <button type="button" onClick={() => onOpen(null)}>{w.all}</button>
      </div>
      <ul className="lg-shelf">
        {shelf.map((g) => {
          const n = currency === 'USD' ? null : local(g.amountUsd), price = n === null ? money('USD', g.amountUsd) : money(currency, n), name = giftName(g.code, g.name, locale);
          // eslint-disable-next-line @next/next/no-img-element
          return <li key={g.code}><button type="button" style={tint(g.code)} onClick={() => onOpen(g)} aria-label={w.open(name, price)}><img src={artOf(g.code)} alt="" loading="lazy" /><span>{price}</span></button></li>;
        })}
      </ul>
    </section>
  );
}

/** Thanks after sending, small enough to leave the stream in sight. It waits while somebody points at it. */
export function GiftThanks({ gift, to, donation, onMore, onClose }: { gift: LiveGiftEvent; to?: string; donation?: string; onMore: () => void; onClose: () => void }) {
  const { w, locale } = useGiftWords(), [held, setHeld] = useState(false);
  useEffect(() => { if (held) return; const t = window.setTimeout(onClose, 9000); return () => window.clearTimeout(t); }, [held, onClose]);
  return (
    <div className="ln lg-thanks" style={tint(gift.code)} role="status" data-no-translate="" onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={artOf(gift.code)} alt="" /><div><b>{w.thanks}</b><p>{w.seen(giftName(gift.code, gift.name, locale), to)}{donation && ` ${w.also(donation)}`}</p><button type="button" className="ln-text" onClick={onMore}>{w.more}</button></div>
      <button type="button" className="lg-x" onClick={onClose} aria-label={w.close}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
    </div>
  );
}
