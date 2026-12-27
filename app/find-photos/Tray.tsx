'use client';
import { useEffect, useState } from 'react';
import { price } from './Album';
import type { FindCopy } from './copy';
import { stampPreviewUrl, type Find } from './usePhotos';

/**
 * What is selected and what to do with it, always within reach of a thumb, and above it what the page has to say. Photos to download and
 * photos to buy are counted apart with the same rules as handleBulkBuy and handleBulkDownload, so the bar never promises something else.
 */
export default function Tray({ f, c }: { f: Find; c: FindCopy }) {
  const free = f.freeAlbumFlow !== 'idle';
  const stamp = (url: string | undefined) => stampPreviewUrl(url, f.viewerId, { buyerId: f.buyerId, refid: f.purchaseRefid });
  const says = f.purchaseNotice || (free ? f.freeStatusMsg : '');
  const { freeStatusMsg, setFreeStatusMsg } = f;
  useEffect(() => {
    if (!freeStatusMsg) return;
    const t = window.setTimeout(() => setFreeStatusMsg(''), 10_000);
    return () => window.clearTimeout(t);
  }, [freeStatusMsg, setFreeStatusMsg]);
  const ids = free ? f.selectedFreePhotoIds : f.selectedPhotoIds, n = ids.size;
  if (!n && !says) return null;

  const thumbs = (free ? f.freeAlbumPhotos.filter((p) => ids.has(p.id)).map((p) => ({ id: p.id, url: p.thumbnailUrl || p.url })) : f.displayedPhotos.filter((p) => ids.has(p.id))).slice(-4);
  let line = '', acts = null;
  if (free) {
    const info = f.getCappedSelectionInfo(), pays = info.overflow > 0 && f.freeAlbumPricePerExtra > 0, sum = price(f.freeAlbumCurrencyAbbr, info.overflow * (f.freeAlbumPricePerExtra || 0));
    line = pays ? c.tray.extras(info.overflow, sum) : info.cap === Infinity ? c.tray.free : c.tray.within;
    acts = <button type="button" className="ln-btn ln-btn-pink" onClick={() => void f.handleFreeCappedDownload()} disabled={f.freeIsProcessing}>{pays ? c.tray.buyExtras(info.overflow, sum) : c.tray.get(info.total)}</button>;
  } else {
    const chosen = f.displayedPhotos.filter((p) => ids.has(p.id));
    const buy = chosen.filter((p) => (p.price ?? 0) > 0 && !p.isPurchased), get = chosen.filter((p) => !!p.isPurchased || (p.price ?? 0) === 0);
    const one = new Set(buy.map((p) => p.currencyAbbreviation || '')).size <= 1;
    // A sum of different currencies means nothing; the payment window converts it.
    const sum = one ? price(buy[0]?.currencyAbbreviation || f.albumCurrencySymbol, buy.reduce((t, p) => t + (p.price ?? 0), 0))
      : [...new Set(buy.map((p) => p.currencyAbbreviation || ''))].map((cur) => price(cur, buy.filter((p) => (p.currencyAbbreviation || '') === cur).reduce((t, p) => t + (p.price ?? 0), 0))).join(' + ');
    line = [get.length > 0 && c.tray.toGet(get.length), buy.length > 0 && c.tray.toBuy(buy.length, sum)].filter(Boolean).join('. ');
    acts = (
      <>
        {get.length > 0 && <button type="button" className={`ln-btn ${buy.length ? 'ln-btn-line' : 'ln-btn-pink'}`} onClick={() => void f.handleBulkDownload()}>{c.tray.get(get.length)}</button>}
        {buy.length > 0 && <button type="button" className="ln-btn ln-btn-pink" onClick={f.handleBulkBuy}>{c.tray.buy(buy.length, sum)}</button>}
      </>
    );
  }
  return (
    <div className="fy-hold" data-dark={f.isOccluded || undefined}>
      {says && <p className="fy-says" role="status">{says}</p>}
      {n > 0 && (
        <div className="fy" role="region" aria-label={c.tray.label}>
          <div className="fy-pics" aria-hidden="true">{thumbs.map((p) => <img key={p.id} src={stamp(p.url)} alt="" draggable={false} />)}</div>
          <p><b aria-live="polite">{c.tray.chosen(n)}</b><span>{line}</span></p>
          <div className="fy-acts"><button type="button" className="ln-text" onClick={() => (free ? f.setSelectedFreePhotoIds : f.setSelectedPhotoIds)(new Set())}>{c.tray.clear}</button>{acts}</div>
        </div>
      )}
    </div>
  );
}

/** After a purchase: the code that opens these photos again, big enough to write down. */
export function SavedCode({ f, c }: { f: Find; c: FindCopy }) {
  const [copied, setCopied] = useState(false);
  const code = f.recentUnlockCode;
  if (!code) return null;
  return (
    <aside className="fy-code" aria-labelledby="fp-saved">
      <p id="fp-saved"><b>{c.saved.title}</b></p>
      <output>{code}</output>
      <p>{c.saved.line}</p>
      <div className="ln-acts">
        <button type="button" className="ln-btn ln-btn-2 ln-btn-navy" onClick={() => { navigator.clipboard?.writeText(code).then(() => setCopied(true)).catch(() => {}); }}>{copied ? c.saved.copied : c.saved.copy}</button>
        <button type="button" className="ln-text" onClick={() => f.setRecentUnlockCode(null)}>{c.saved.close}</button>
      </div>
    </aside>
  );
}
