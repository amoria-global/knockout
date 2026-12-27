import fs from 'node:fs';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('./exploreApi', async (orig) => ({ ...(await orig<typeof import('./exploreApi')>()), fetchItem: () => Promise.reject(new Error('off')), fetchFeed: () => Promise.reject(new Error('off')) }));
import { EXPLORE } from './copy';
import type { ExploreItem } from './exploreApi';
import Field from './Field';
import Look from './Look';
import { Basket, Bought } from './Windows';
import type { Shop } from './useExplore';

const c = EXPLORE.en, none = () => {};
/** The words by their key, so a test names what is said, not how. */
const t = Object.assign((k: string, v?: Record<string, unknown>) => (v ? `${k}:${Object.values(v).join(',')}` : k), {}) as never;
const item = (id: string, x: Partial<ExploreItem> = {}): ExploreItem => ({ id, albumId: 'a', mediaType: 'PHOTO', title: `Photo ${id}`, category: 'NATURE', categoryLabel: 'Nature', creator: { id: 'm', name: 'Sky Edition', logo: null }, thumbnailUrl: `/${id}.jpg`, previewUrl: `/${id}-view.jpg`, srcset: {}, width: 900, height: 1200, aspectRatio: 0.75, price: { listing: 5, listingCurrency: 'USD', amount: 5, currency: 'USD' }, tags: [], licence: '', original: { width: 3024, height: 4032, megapixels: 12.2, format: 'JPG', sizeBytes: 1 }, ...x });
const shop = (x: object = {}) => new Proxy({ cart: [], suggest: [], removedNote: 0, quote: null, email: '', f: { cur: 'USD' }, unlocked: null, code: '', ownBusy: false, ownError: '', recoverEmail: '', recoverSent: false, ...x } as Record<string, unknown>, { get: (o, k: string) => (k in o ? o[k] : none) }) as unknown as Shop;

let host: HTMLDivElement, root: Root;
beforeEach(() => { host = document.body.appendChild(document.createElement('div')); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
const show = (el: React.ReactElement) => act(async () => { root.render(el); });
const press = (label: string) => act(async () => { [...host.querySelectorAll('button')].find((b) => b.textContent?.includes(label))!.click(); });
const look = (x: object = {}) => <Look item={item('a')} list={[item('a'), item('b')]} title="KCC" t={t} c={c} currency="USD" onClose={none} onStep={none} onShow={none} inCart={false} onCart={none} onBuy={none} saved={false} onSave={none} onOpen={none} onUnlock={none} {...x} />;

describe('Explore', () => {
  it('fills the wall from one photo as well as from many, and only with real ones', async () => {
    for (const n of [1, 3, 14, 200]) {
      const items = Array.from({ length: n }, (_, i) => item(`p${i}`));
      await show(<Field items={items} c={c} onOpen={none} />);
      const cols = [...host.querySelectorAll('.xf-col')];
      expect(cols.length, `${n}`).toBeGreaterThanOrEqual(4);
      for (const col of cols) expect(col.children.length, `${n}`).toBeGreaterThan(0);
      // However large the shop, the page stays light.
      expect(host.querySelectorAll('img').length).toBeLessThan(260);
    }
    await show(<Field items={[]} c={c} onOpen={none} />);
    expect(host.querySelector('img')).toBeNull();
    expect(host.querySelector('button')).toBeNull();
  });

  it('hangs the preview on the wall, never the original, and takes it down again', async () => {
    await show(look());
    expect(host.textContent).toContain('3024 × 4032 px');
    await press(c.wall);
    expect(host.querySelector('.xv-frame img')?.getAttribute('src')).toBe('/a-view.jpg');
    await press(c.photo);
    expect(host.querySelector('.xv-frame')).toBeNull();
  });

  it('offers no wall for a clip, and both ways to a clip that is paid for', async () => {
    const onUnlock = vi.fn();
    await show(look({ item: item('v', { mediaType: 'VIDEO', durationSeconds: 40 }), onUnlock }));
    expect(host.textContent).not.toContain(c.wall);
    await press('alreadyBoughtQ');
    expect(onUnlock).toHaveBeenCalled();
  });

  it('cannot go to payment before the server has said the price', async () => {
    const cart = [{ id: 'a', title: 'KCC', thumbnailUrl: null, mediaType: 'PHOTO' }];
    const pay = () => host.querySelector<HTMLButtonElement>('[type="submit"]')!;
    await show(<Basket s={shop({ cart, quoteBusy: true })} t={t} c={c} />);
    expect(pay().disabled).toBe(true);
    await show(<Basket s={shop({ cart, quoteBusy: false, quote: { lines: [], groups: [], unavailable: [], total: 5, currency: 'USD' } })} t={t} c={c} />);
    expect(pay().disabled).toBe(false);
    expect(host.textContent).toContain('USD 5.00');
  });

  it('keeps the code and the email way to a purchase in sight together', async () => {
    await show(<Bought s={shop()} t={t} c={c} />);
    expect(host.textContent).toContain('codeHint');
    expect(host.textContent).toContain('recoverTitle');
  });

  it('has all its words in French and Spanish', () => {
    const src = fs.readdirSync('app/explore').filter((n) => /\.tsx?$/.test(n) && !n.includes('.test.')).map((n) => fs.readFileSync(`app/explore/${n}`, 'utf8')).join('');
    const same = new Set(['photos', 'clips', 'photo', 'clip', 'pause', 'total', 'type', 'approx', 'original']);
    const words = (l: string) => JSON.parse(fs.readFileSync(`messages/${l}.json`, 'utf8')).explore as Record<string, string>;
    const en = words('en');
    for (const l of ['fr', 'es']) { const w = words(l); for (const k of Object.keys(en)) if (!same.has(k) && new RegExp(`\\bt\\("${k}"`).test(src)) expect(w[k], `${l}.${k}`).not.toBe(en[k]); }
  });
});
