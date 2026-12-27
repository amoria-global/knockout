'use client';
import { useMemo, type CSSProperties } from 'react';
import Title from '../landing/Title';
import type { FindCopy } from './copy';
import { NOBODY } from './pictures';
import { stampPreviewUrl, type Find, type PhotoItem } from './usePhotos';

/** Money the way the album says it. */
export const price = (currency: string | undefined, amount: number | undefined) => `${currency || 'RF'} ${(amount ?? 0).toLocaleString('en-US')}`;

/** One photo on the sheet, from a free album or from a paid one. */
interface Cell { photo: PhotoItem; order: number; owned: boolean; locked: boolean; selectable: boolean; tag: string; act: string | null }

/** The photographer's name, over and over, on what is not paid for. The server stamps its own mark into the picture as well. */
function marks(name: string): CSSProperties {
  const safe = name.toUpperCase().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="84" viewBox="0 0 150 84"><text x="75" y="48" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="700" letter-spacing="2" fill="rgba(255,255,255,0.6)" text-anchor="middle" transform="rotate(-24 75 44)">${safe}</text></svg>`;
  return { backgroundImage: `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")` };
}

/** The album: whose it is, what it costs, and every photo in its own shape. */
export default function Album({ f, c }: { f: Find; c: FindCopy }) {
  const free = f.freeAlbumFlow !== 'idle';
  const capped = free && (f.freeAlbumMax !== null || f.freeAlbumPricePerExtra > 0);
  const stamp = (url: string | undefined) => stampPreviewUrl(url, f.viewerId, { buyerId: f.buyerId, refid: f.purchaseRefid });
  const picked = free ? f.selectedFreePhotoIds : f.selectedPhotoIds;
  const toggle = free ? f.toggleFreePhotoSelected : f.togglePhotoSelected;

  const cells: Cell[] = useMemo(() => {
    const order = new Map([...picked].map((id, i) => [id, i + 1]));
    if (free) return f.freeAlbumPhotos.map((p) => ({
      photo: { id: p.id, url: p.thumbnailUrl || p.url, fullUrl: p.url || p.thumbnailUrl, alt: p.caption || c.claim.free, width: p.width, height: p.height },
      order: order.get(p.id) ?? 0, owned: f.freeAcquiredIds.has(p.id), locked: capped && !f.freeAcquiredIds.has(p.id), selectable: true, tag: f.freeAcquiredIds.has(p.id) ? c.album.yours : '', act: null,
    }));
    return f.displayedPhotos.map((p) => {
      const paid = (p.price ?? 0) > 0, owned = !!p.isPurchased, money = price(p.currencyAbbreviation || f.albumCurrencySymbol, p.price);
      return { photo: p, order: order.get(p.id) ?? 0, owned, locked: paid && !owned, selectable: owned || !paid || !!p.albumId, tag: owned ? c.album.yours : paid ? money : c.album.freeTag, act: owned || !paid ? c.album.download : c.album.buy(money) };
    });
  }, [free, capped, picked, f.freeAlbumPhotos, f.freeAcquiredIds, f.displayedPhotos, f.albumCurrencySymbol, c]);

  const mark = useMemo(() => marks(f.freeAlbumPhotographer || 'Preview'), [f.freeAlbumPhotographer]);
  // A search looks through many events: each gets its name over its own photos.
  const titles = !free && f.isFiltered ? [...new Set(cells.map((x) => x.photo.eventTitle || ''))] : [];
  const groups = titles.length > 1 ? titles.map((t) => ({ title: t || c.album.untitled, cells: cells.filter((x) => (x.photo.eventTitle || '') === t) })) : [{ title: '', cells }];
  const cover = cells[0]?.photo.url, n = cells.length;
  // Said once for the album only when every price in it is the same.
  const priced = free ? [] : f.displayedPhotos.filter((p) => (p.price ?? 0) > 0);
  const one = priced.length > 0 && priced.length === n && priced.every((p) => p.price === priced[0].price && p.currencyAbbreviation === priced[0].currencyAbbreviation) ? price(priced[0].currencyAbbreviation || f.albumCurrencySymbol, priced[0].price) : '';
  const daysLeft = free && f.freeAlbumExpiresAt ? Math.ceil((new Date(f.freeAlbumExpiresAt).getTime() - Date.now()) / 86_400_000) : null;
  const mine = f.isFiltered && !f.freeAlbumTitle;
  const choosable = cells.filter((x) => x.selectable);
  const selecting = picked.size > 0;
  const all = () => (free ? f.setSelectedFreePhotoIds : f.setSelectedPhotoIds)(new Set(choosable.map((x) => x.photo.id)));
  const tap = (x: Cell) => { if (selecting && x.selectable) toggle(x.photo.id); else f.setSelectedPhoto(x.photo); };
  const cap = capped ? f.getCappedSelectionInfo() : null;

  if (n === 0) return (
    <section className="fa" data-none="" aria-labelledby="fp-title">
      <div className="fa-none">
        <div aria-hidden="true">{NOBODY.map((src) => <img key={src} src={src} alt="" width={240} height={320} />)}</div>
        <h1 id="fp-title" role="status">{c.album.none}</h1>
        <p>{c.album.noneLine}</p>
        <div className="ln-acts">
          {!free && <button type="button" className="ln-btn ln-btn-pink" onClick={() => f.setIsScanModalOpen(true)}>{c.album.tryAgain}</button>}
          {!free && f.allPhotos.length > 0 && <button type="button" className="ln-btn ln-btn-line" onClick={f.handleShowAll}>{c.album.showAll}</button>}
          {f.unlockAlbumInScope && <button type="button" className="ln-btn ln-btn-line" onClick={() => { f.setUnlockError(null); f.setUnlockOpen(true); }}>{c.album.paidBefore}</button>}
          {!free && <button type="button" className="ln-text" onClick={f.startOver}>{c.album.other}</button>}
        </div>
      </div>
    </section>
  );

  return (
    <section className="fa" aria-labelledby="fp-title" data-dark={f.isOccluded || undefined} onContextMenu={(e) => { if (!free || capped) e.preventDefault(); }}>
      <header className="fa-top">
        {cover && <div className="fa-glow" aria-hidden="true"><img src={stamp(cover)} alt="" draggable={false} /></div>}
        <div className="ln-in">
          <p className="fp-kind">{free ? c.album.free : f.isFiltered ? c.album.matched : c.album.paid}</p>
          <Title as="h1" id="fp-title" text={mine ? c.album.mine : f.freeAlbumTitle || c.album.untitled} />
          <ul className="fa-facts">
            {f.freeAlbumPhotographer && <li>{c.claim.by(f.freeAlbumPhotographer)}</li>}
            <li>{c.album.count(n)}</li>
            {titles.length > 1 && <li>{c.album.events(titles.length)}</li>}
            {one && <li>{c.album.each(one)}</li>}
            {daysLeft !== null && daysLeft <= 7 && <li data-warn="">{c.album.ends(daysLeft)}</li>}
          </ul>
          <div className="fa-acts">
            {!free && <button type="button" className="ln-btn ln-btn-pink" onClick={() => f.setIsScanModalOpen(true)}>{f.isFiltered ? c.album.tryAgain : c.album.selfie}</button>}
            {!free && f.isFiltered && f.allPhotos.length > 0 && <button type="button" className="ln-btn ln-btn-line" onClick={f.handleShowAll}>{c.album.showAll}</button>}
            {f.unlockAlbumInScope && <button type="button" className="ln-btn ln-btn-line" onClick={() => { f.setUnlockError(null); f.setUnlockOpen(true); }}>{c.album.paidBefore}</button>}
            {!free && <button type="button" className="ln-text" onClick={f.startOver}>{c.album.other}</button>}
          </div>
          {cap && (
            <div className="fa-quota">
              <p><b>{c.album.quota}</b><span>{c.album.used(cap.freeQuotaUsedNew, cap.cap === Infinity ? '∞' : cap.cap)}</span></p>
              <div role="progressbar" aria-label={c.album.quota} aria-valuemin={0} aria-valuemax={cap.cap === Infinity ? undefined : cap.cap} aria-valuenow={cap.freeQuotaUsedNew}><i style={{ width: `${cap.cap === Infinity || cap.cap === 0 ? 0 : Math.min(100, (cap.freeQuotaUsedNew / cap.cap) * 100)}%` }} /></div>
              <p className="ln-fine">{[f.freeAlbumPricePerExtra > 0 && c.album.extra(price(f.freeAlbumCurrencyAbbr, f.freeAlbumPricePerExtra)), cap.overflow > 0 && c.album.extras(cap.overflow), f.freeAcquiredIds.size > 0 && c.album.owned(f.freeAcquiredIds.size)].filter(Boolean).join('. ')}</p>
            </div>
          )}
        </div>
      </header>

      <div className="fa-body">
        <div className="fa-bar"><p className="ln-fine">{c.album.hint}</p>{!capped && choosable.length > 1 && picked.size < choosable.length && <button type="button" className="ln-text" onClick={all}>{c.album.selectAll}</button>}</div>
        {groups.map((g) => (
          <div key={g.title} className="fa-event">
            {g.title && <h2>{g.title}<small>{c.album.count(g.cells.length)}</small></h2>}
            <ul className="fa-sheet" data-selecting={selecting || undefined}>
              {g.cells.map((x) => {
                const i = cells.indexOf(x);
                const id = x.photo.id, ratio = f.photoRatios[id] ?? (x.photo.width && x.photo.height ? x.photo.width / x.photo.height : 1.35), there = f.loadedPhotoIds.has(id);
                return (
                  <li key={id} style={{ '--r': ratio, '--i': Math.min(i, 14) } as CSSProperties} data-on={x.order > 0 || undefined} data-owned={x.owned || undefined} data-there={there || undefined}>
                    <button type="button" className="fa-pic ck-keep-radius" onClick={() => tap(x)} aria-label={`${selecting && x.selectable ? (x.order ? c.album.unselect : c.album.select) : c.album.view}: ${x.photo.alt}, ${i + 1}`}>
                      <img src={stamp(x.photo.url)} alt="" draggable={false} loading={i < 6 ? 'eager' : 'lazy'} fetchPriority={i < 3 ? 'high' : undefined} decoding="async"
                        ref={(el) => f.markPhotoLoaded(id, el)} onLoad={(e) => f.markPhotoLoaded(id, e.currentTarget)} />
                      {x.locked && <span className="fa-marks" style={mark} aria-hidden="true" />}
                    </button>
                    {x.selectable && <button type="button" className="fa-pick" aria-pressed={x.order > 0} aria-label={`${x.order ? c.album.unselect : c.album.select}, ${i + 1}`} onClick={() => toggle(id)}><i>{x.order || ''}</i></button>}
                    {x.tag && <span className="fa-tag">{x.tag}</span>}
                    {x.act && <button type="button" className="fa-act" onClick={() => f.handleDownloadClick(x.photo)}>{x.act}</button>}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

/** While an album opens from a link: its shape, before its photos. */
export function Opening({ c }: { c: FindCopy }) {
  return (
    <section className="fa fa-opening" aria-busy="true">
      <div className="fa-top"><div className="ln-in"><p className="fp-kind" role="status">{c.gate.opening}</p><span /><span /></div></div>
      <div className="fa-body"><ul className="fa-sheet" aria-hidden="true">{[1.5, 0.72, 1.35, 1.5, 0.75, 1.5, 1.35, 0.72, 1.5].map((r, i) => <li key={i} style={{ '--r': r } as CSSProperties} />)}</ul></div>
    </section>
  );
}
