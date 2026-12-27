'use client';
import { useMemo, type CSSProperties } from 'react';
import Title from '../landing/Title';
import Stage from './Stage';
import type { FindCopy } from './copy';
import { NOBODY } from './pictures';
import { stampPreviewUrl, type Find, type PhotoItem } from './usePhotos';

/** Money the way the album says it. */
export const price = (currency: string | undefined, amount: number | undefined) => `${currency || 'RF'} ${(amount ?? 0).toLocaleString('en-US')}`;

/** One photo on the sheet, from a free album or from a paid one. */
export interface Cell { photo: PhotoItem; order: number; owned: boolean; locked: boolean; selectable: boolean; tag: string; act: string | null }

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

  // What is not paid for is signed once, like a print. What really protects it: only a 640 px copy leaves the server before that.
  const sign = f.freeAlbumPhotographer || 'Connekyt';
  const ratioOf = (x: Cell) => f.photoRatios[x.photo.id] ?? (x.photo.width && x.photo.height ? x.photo.width / x.photo.height : 1.35);
  // A search looks through many events: each gets its name over its own photos.
  const titles = !free && f.isFiltered ? [...new Set(cells.map((x) => x.photo.eventTitle || ''))] : [];
  const groups = titles.length > 1 ? titles.map((t) => ({ title: t || c.album.untitled, cells: cells.filter((x) => (x.photo.eventTitle || '') === t) })) : [{ title: '', cells }];
  const n = cells.length;
  // Said once for the album only when every price in it is the same.
  const priced = free ? [] : f.displayedPhotos.filter((p) => (p.price ?? 0) > 0);
  const one = priced.length > 0 && priced.length === n && priced.every((p) => p.price === priced[0].price && p.currencyAbbreviation === priced[0].currencyAbbreviation) ? price(priced[0].currencyAbbreviation || f.albumCurrencySymbol, priced[0].price) : '';
  const daysLeft = free && f.freeAlbumExpiresAt ? Math.ceil((new Date(f.freeAlbumExpiresAt).getTime() - Date.now()) / 86_400_000) : null;
  const mine = f.isFiltered && !f.freeAlbumTitle;
  const choosable = cells.filter((x) => x.selectable);
  const selecting = picked.size > 0;
  const all = () => (free ? f.setSelectedFreePhotoIds : f.setSelectedPhotoIds)(new Set(choosable.map((x) => x.photo.id)));
  const tap = (x: Cell) => { if (selecting && x.selectable) toggle(x.photo.id); else f.setSelectedPhoto(x.photo); };
  // A handful is all on the stage already; more of them also hang on the wall under it.
  const wall = n > 3 || groups.length > 1;
  const selectAll = !capped && choosable.length > 1 && picked.size < choosable.length && <button type="button" className="ln-text" onClick={all}>{c.album.selectAll}</button>;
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
      <Stage cells={cells} ratioOf={ratioOf} stamp={stamp} sign={sign} c={c} onOpen={(x) => f.setSelectedPhoto(x.photo)} onSeen={f.markPhotoLoaded} there={(id) => f.loadedPhotoIds.has(id)}
        bar={(x) => (
          <>
            {!wall && selectAll}
            {x.selectable && <button type="button" className="ln-btn ln-btn-line" aria-pressed={x.order > 0} onClick={() => toggle(x.photo.id)}>{x.order ? c.viewer.added : c.viewer.add}</button>}
            {x.act && <button type="button" className="ln-btn ln-btn-navy" onClick={() => f.handleDownloadClick(x.photo)}>{x.act}</button>}
          </>
        )}>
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
      </Stage>

      {wall && <div className="fa-body">
        <div className="fa-bar"><div><h2>{c.album.wall}</h2><p className="ln-fine">{c.album.hint}</p></div>{selectAll}</div>
        {groups.map((g) => (
          <div key={g.title} className="fa-event">
            {g.title && <h3>{g.title}<small>{c.album.count(g.cells.length)}</small></h3>}
            <ul className="fa-sheet" data-selecting={selecting || undefined}>
              {g.cells.map((x) => {
                const i = cells.indexOf(x);
                const id = x.photo.id, ratio = ratioOf(x), there = f.loadedPhotoIds.has(id);
                return (
                  <li key={id} style={{ '--r': ratio, '--i': Math.min(i, 14) } as CSSProperties} data-on={x.order > 0 || undefined} data-owned={x.owned || undefined} data-there={there || undefined}>
                    <button type="button" className="fa-pic ck-keep-radius" onClick={() => tap(x)} aria-label={`${selecting && x.selectable ? (x.order ? c.album.unselect : c.album.select) : c.album.view}: ${x.photo.alt}, ${i + 1}`}>
                      <img src={stamp(x.photo.url)} alt="" draggable={false} loading={i < 6 ? 'eager' : 'lazy'} fetchPriority={i < 3 ? 'high' : undefined} decoding="async"
                        ref={(el) => f.markPhotoLoaded(id, el)} onLoad={(e) => f.markPhotoLoaded(id, e.currentTarget)} />
                      {x.locked && !x.photo.signed && <span className="fa-sign" aria-hidden="true">{sign}</span>}
                    </button>
                    {x.selectable && <button type="button" className="fa-pick" aria-pressed={x.order > 0} aria-label={`${x.order ? c.album.unselect : c.album.select}, ${i + 1}`} onClick={() => toggle(id)}><i>{x.order || ''}</i></button>}
                    {x.tag && x.tag !== one && <span className="fa-tag">{x.tag}</span>}
                    {x.act && <button type="button" className="fa-act" onClick={() => f.handleDownloadClick(x.photo)}>{x.act}</button>}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>}
    </section>
  );
}

/** While an album opens from a link: its shape, before its photos. */
export function Opening({ c }: { c: FindCopy }) {
  return (
    <section className="fa fa-opening" aria-busy="true">
      <div className="fd"><div className="ln-in fd-in"><div className="fd-say"><p className="fp-kind" role="status">{c.gate.opening}</p><span /><span /></div><div className="fd-show" aria-hidden="true"><i /><i /><i /></div></div></div>
    </section>
  );
}
