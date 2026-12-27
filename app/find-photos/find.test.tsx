import fs from 'node:fs';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import Album from './Album';
import { FIND } from './copy';
import Mirror from './Mirror';
import { CLAIM, COLUMNS, GUESTS, NOBODY } from './pictures';
import Tray from './Tray';
import type { Find, PhotoItem } from './usePhotos';
import { UnlockWindow } from './Windows';

const c = FIND.en, none = () => {};
const photo = (id: string, x: Partial<PhotoItem> = {}): PhotoItem => ({ id, url: `/${id}.jpg`, alt: 'Photo', price: 2000, albumId: 'al', currencyAbbreviation: 'RWF', ...x });
/** The page's knowledge as a plain object: only what a part reads. */
const find = (x: Partial<Record<keyof Find, unknown>> = {}) => new Proxy({
  freeAlbumFlow: 'idle', displayedPhotos: [], allPhotos: [], freeAlbumPhotos: [], selectedPhotoIds: new Set(), selectedFreePhotoIds: new Set(), freeAcquiredIds: new Set(), loadedPhotoIds: new Set(),
  photoRatios: {}, freeAlbumMax: null, freeAlbumPricePerExtra: 0, freeAlbumTitle: '', freeAlbumPhotographer: '', freeStatusMsg: '', purchaseNotice: null, scanError: null, uploadedPreview: null, unlockError: null, unlockCodeInput: '', unlockEmailInput: '', viewerId: 'v', albumCurrencySymbol: 'RF', unlockAlbumInScope: null, isFiltered: false, cameraRefused: false, isScanning: false, isCameraActive: false, isOccluded: false, unlockLoading: false,
  ...x,
} as Record<string, unknown>, { get: (o, k: string) => (k in o ? o[k] : none) }) as unknown as Find;

let host: HTMLDivElement, root: Root;
beforeEach(() => { host = document.body.appendChild(document.createElement('div')); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
const show = (el: React.ReactElement) => act(async () => { root.render(el); });

describe('Find My Photos', () => {
  it('has its own pictures: none from another page, and every one is there', () => {
    const src = fs.readdirSync('app/find-photos').filter((n) => !n.includes('.test.')).map((n) => fs.readFileSync(`app/find-photos/${n}`, 'utf8')).join('');
    expect(src).not.toMatch(/\/landing\/[\w$-]+\.(webp|jpg|avif)|landing\/wall/);
    for (const p of [...GUESTS.map((g) => g.src), ...COLUMNS.flat(), ...CLAIM, ...NOBODY]) expect(fs.existsSync(`public${p}`), p).toBe(true);
  });

  it('counts what will be downloaded and what will be paid apart, and sums only the unpaid', async () => {
    const all = [photo('a'), photo('b'), photo('mine', { isPurchased: true }), photo('gift', { price: 0 })];
    await show(<Tray f={find({ displayedPhotos: all, selectedPhotoIds: new Set(all.map((p) => p.id)) })} c={c} />);
    expect(host.textContent).toContain('4 photos selected');
    expect(host.textContent).toContain('Download 2');
    expect(host.textContent).toContain('Buy 2 for RWF 4,000');
  });

  it('never adds two currencies together', async () => {
    const all = [photo('a'), photo('b', { price: 5, currencyAbbreviation: 'USD' })];
    await show(<Tray f={find({ displayedPhotos: all, selectedPhotoIds: new Set(['a', 'b']) })} c={c} />);
    expect(host.textContent).toContain('RWF 2,000 + USD 5');
  });

  it('says what went wrong after a payment even when nothing is selected', async () => {
    await show(<Tray f={find({ purchaseNotice: c.notices.waiting, freeAlbumFlow: 'verified', getCappedSelectionInfo: () => ({ overflow: 0, total: 0, cap: Infinity }) })} c={c} />);
    expect(host.querySelector('[role="status"]')?.textContent).toBe(c.notices.waiting);
  });

  it('puts each event over its own photos, with the shape of a photo before it has loaded', () => {
    const html = renderToStaticMarkup(<Album f={find({ isFiltered: true, displayedPhotos: [photo('a', { eventTitle: 'Gala', width: 600, height: 400 }), photo('b', { eventTitle: 'Wedding' })] })} c={c} />);
    expect(html).toContain('Gala<small>1 photo');
    expect(html).toContain('from 2 events');
    expect(html).toContain('--r:1.5');
  });

  it('shows a handful on the stage alone, and hangs more of them on the wall too', () => {
    const of = (n: number) => renderToStaticMarkup(<Album f={find({ freeAlbumTitle: 'PC', displayedPhotos: Array.from({ length: n }, (_, i) => photo(`p${i}`)) })} c={c} />);
    expect(of(2)).not.toContain('fa-sheet');
    expect(of(2)).toContain(c.album.selectAll);
    expect(of(2)).toContain('Buy for RWF 2,000');
    expect(of(4)).toContain('fa-sheet');
  });

  it('signs what is not paid for once, with the name of the photographer, and leaves what is yours clean', () => {
    const html = renderToStaticMarkup(<Album f={find({ freeAlbumPhotographer: 'Kigali Lens', displayedPhotos: [photo('a'), photo('b', { isPurchased: true }), photo('c', { price: 0 }), photo('d'), photo('e', { signed: true })] })} c={c} />);
    // On the wall: "a" and "d". The server signed "e" itself.
    expect(html.match(/class="fa-sign"[^>]*>Kigali Lens</g)).toHaveLength(2);
  });

  it('does not claim photos when a search found none', () => {
    const html = renderToStaticMarkup(<Album f={find({ isFiltered: true })} c={c} />);
    expect(html).toContain(c.album.none);
    expect(html).not.toContain(c.album.matched);
  });

  it('explains a photo without a face, and a camera that stayed shut, in words', async () => {
    await show(<Mirror f={find({ scanError: 'NO_FACE', uploadedPreview: 'data:,' })} c={c} />);
    expect(host.textContent).toContain(c.mirror.noFace);
    expect(host.textContent).not.toContain('NO_FACE');
    // The same photo would fail again: it is not offered.
    expect(host.textContent).not.toContain(c.mirror.find);
    await show(<Mirror f={find({ cameraRefused: true })} c={c} />);
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(c.mirror.refused);
  });

  it('keeps both ways back to paid photos in sight, and closes with Escape unless it is busy', async () => {
    const setUnlockOpen = vi.fn();
    const at = (x: object) => <UnlockWindow f={find({ setUnlockOpen, ...x })} c={c} />;
    await show(at({ unlockMode: 'code', unlockLoading: true }));
    for (const door of [c.unlock.code, c.unlock.email]) expect(host.textContent).toContain(door);
    await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    expect(setUnlockOpen).not.toHaveBeenCalled();
    await show(at({ unlockMode: 'email' }));
    for (const door of [c.unlock.code, c.unlock.email]) expect(host.textContent).toContain(door);
    await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    expect(setUnlockOpen).toHaveBeenCalledWith(false);
  });
});
