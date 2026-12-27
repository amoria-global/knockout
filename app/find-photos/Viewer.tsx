'use client';
import { useEffect, useRef } from 'react';
import { price } from './Album';
import type { FindCopy } from './copy';
import { stampPreviewUrl, type Find } from './usePhotos';

const Arrow = ({ back = false }) => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" style={back ? { transform: 'scaleX(-1)' } : undefined}><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/**
 * One photo with the lights down, in either theme, and the others in a strip under it. Arrows, arrow keys and swiping go through the
 * list the photo came from. What is not paid for keeps its marks: the frosted bands, the server's stamp, no menu, no dragging.
 */
export default function Viewer({ f, c }: { f: Find; c: FindCopy }) {
  const p = f.selectedPhoto!, list = f.lightboxList, at = f.lightboxIndex, box = useRef<HTMLDivElement>(null), strip = useRef<HTMLDivElement>(null);
  const stamp = (url: string | undefined) => stampPreviewUrl(url, f.viewerId, { buyerId: f.buyerId, refid: f.purchaseRefid });
  const free = f.freeAlbumPhotos.some((x) => x.id === p.id), paid = !free && (p.price ?? 0) > 0, locked = paid && !p.isPurchased;
  const selectable = free || !!p.isPurchased || !paid || !!p.albumId;
  const on = free ? f.selectedFreePhotoIds.has(p.id) : f.selectedPhotoIds.has(p.id);
  const toggle = () => (free ? f.toggleFreePhotoSelected : f.togglePhotoSelected)(p.id);
  const close = () => f.setSelectedPhoto(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null, was = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    box.current?.focus();
    const tab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !box.current) return;
      const all = [...box.current.querySelectorAll<HTMLElement>('button:not(:disabled)')], first = all[0], last = all[all.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last?.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', tab);
    return () => { document.removeEventListener('keydown', tab); document.body.style.overflow = was; opener?.focus?.(); };
  }, []);
  useEffect(() => {
    const s = strip.current, el = s?.children[at] as HTMLElement | undefined;
    if (s && el) s.scrollTo({ left: el.offsetLeft - s.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' });
  }, [at]);

  return (
    <div ref={box} className="fv" role="dialog" aria-modal="true" aria-label={c.viewer.label} tabIndex={-1} data-dark={f.isOccluded || undefined} onContextMenu={(e) => e.preventDefault()}
      onTouchStart={(e) => { f.lightboxTouchX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        const from = f.lightboxTouchX.current;
        f.lightboxTouchX.current = null;
        if (from == null || strip.current?.contains(e.target as Node)) return;
        const by = e.changedTouches[0].clientX - from;
        if (Math.abs(by) > 48) f.stepLightbox(by < 0 ? 1 : -1);
      }}>
      <div className="fv-room" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
        <figure key={p.id}>
          <img src={stamp(p.fullUrl || p.url)} alt={p.alt} draggable={false} />
          {locked && <span className="fv-frost" aria-hidden="true"><i /><i /><i /><i /></span>}
        </figure>
        {/* The next ones are fetched already, so that going on feels instant. */}
        {[list[at - 1], list[at + 1]].filter(Boolean).map((x) => <img key={x.id} src={stamp(x.fullUrl || x.url)} alt="" hidden />)}
        {at > 0 && <button type="button" className="fv-go" data-back="" aria-label={c.viewer.prev} onClick={() => f.stepLightbox(-1)}><Arrow back /></button>}
        {at >= 0 && at < list.length - 1 && <button type="button" className="fv-go" aria-label={c.viewer.next} onClick={() => f.stepLightbox(1)}><Arrow /></button>}
      </div>

      <div className="fv-side">
        <p className="fv-who"><b>{f.freeAlbumPhotographer || p.eventTitle || c.viewer.photographer}</b><span role="status">{c.viewer.of(at + 1, list.length)}</span></p>
        <div>
          <h2>{free || !paid ? c.viewer.freeTitle : p.isPurchased ? c.viewer.ownedTitle : price(p.currencyAbbreviation || f.albumCurrencySymbol, p.price)}</h2>
          <p>{free ? c.viewer.freeLine : locked ? c.viewer.paidLine : p.isPurchased ? c.viewer.ownedLine : null}</p>
        </div>
        <div className="fv-acts">
          {!free && <button type="button" className="ln-btn ln-btn-pink" onClick={() => f.handleDownloadClick(p)}>{locked ? c.viewer.buy : p.isPurchased ? c.viewer.original : c.viewer.download}</button>}
          {selectable && <button type="button" className={`ln-btn ${free && !on ? 'ln-btn-pink' : 'fv-pick'}`} aria-pressed={on} onClick={toggle}>{on ? c.viewer.added : c.viewer.add}</button>}
        </div>
        {locked && <p className="fv-note">{c.viewer.preview}</p>}
      </div>

      {list.length > 1 && (
        <div ref={strip} className="fv-strip">
          {list.map((x, i) => <button key={x.id} type="button" className="ck-keep-radius" aria-label={c.viewer.of(i + 1, list.length)} aria-current={i === at || undefined} onClick={() => f.stepLightbox(i - at)}><img src={stamp((x as { thumbnailUrl?: string }).thumbnailUrl || x.url)} alt="" loading="lazy" draggable={false} /></button>)}
        </div>
      )}
      <button type="button" className="fv-x" onClick={close} aria-label={c.viewer.close}><svg width="17" height="17" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m2 2 12 12M14 2 2 14" /></svg></button>
    </div>
  );
}
