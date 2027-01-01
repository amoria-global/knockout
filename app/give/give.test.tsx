import fs from 'node:fs';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { alternates } from '@/lib/i18n/paths';
import { isServerPage } from '@/lib/seo/serverPages';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const create = vi.fn(), event = vi.fn();
vi.mock('@/lib/APIs/public', () => ({
  createPublicDonation: (...a: unknown[]) => create(...a), getPublicEventById: (...a: unknown[]) => event(...a), getDonationTiers: async () => ({ success: true, data: { tiers: [1000, 2000, 5000, 10000].map((amount) => ({ amount })), baseCurrency: 'RWF' } }),
  getCurrencyRates: async () => ({ success: true, data: { RWF: { rateToUsd: 1460 }, USD: { rateToUsd: 1 }, KES: { rateToUsd: 129 }, XXX: { rateToUsd: null } } }), getCurrencies: async () => ({ success: true, data: [{ id: 'id-rwf', code: 'RWF' }, { id: 'id-usd', code: 'USD' }, { id: 'id-kes', code: 'KES' }] }),
}));
const paying = vi.fn();
vi.mock('next/dynamic', () => ({ default: (load: () => unknown) => (String(load).includes('XentriPayModal') ? (p: { onClose: () => void; onSuccess: () => void }) => { paying(p); return <div data-pay=""><button type="button" onClick={p.onSuccess}>paid</button><button type="button" onClick={p.onClose}>leave</button></div>; } : () => null) }));
vi.mock('../providers/LanguageProvider', async () => ({ LanguageContext: (await import('react')).createContext(undefined), useLanguage: () => ({ locale: 'en' }) }));
vi.mock('../components/navbar', () => ({ default: () => null }));
vi.mock('./basket', () => ({ buildBasket: () => null }));
import { GIVE_COPY } from './copy';
import Give from './Give';
import { round, woven } from './money';
import { PATTERNS } from './patterns';
import { giveMetadata } from './server';

let host: HTMLDivElement, root: Root;
beforeEach(() => {
  create.mockReset(); event.mockReset(); paying.mockClear(); window.history.replaceState(null, '', '/user/donations'); Element.prototype.scrollIntoView = vi.fn();
  window.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
  globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof IntersectionObserver;
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); });
const show = () => act(async () => root.render(<Give />));
const press = (t: string) => act(async () => { [...host.querySelectorAll('button')].find((b) => b.textContent!.includes(t))!.click(); });
const fill = (sel: string, t: string) => act(async () => { const i = host.querySelector<HTMLInputElement>(sel)!; Object.getOwnPropertyDescriptor(Object.getPrototypeOf(i), 'value')!.set!.call(i, t); i.dispatchEvent(new Event('input', { bubbles: true })); });
const name = async () => { await fill('#gv-first', 'Aline'); await fill('#gv-last', 'Uwase'); await fill('#gv-email', 'qa@example.com'); };

describe('giving', () => {
  it('sends the amount, the currency and the purpose, and opens the payment for exactly that', async () => {
    create.mockResolvedValue({ success: true, data: { id: 'd1' } }); await show(); await press('10,000'); await press('Education'); await press('Close the basket with RWF 10,000'); await name(); await fill('textarea', 'With love'); await press('Give RWF 10,000');
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ amount: '10000', currencyId: 'id-rwf', donorName: 'Aline Uwase', donorEmail: 'qa@example.com', message: 'For: Education. With love', eventId: undefined }));
    expect(paying).toHaveBeenCalledWith(expect.objectContaining({ amount: 10000, currencyCode: 'RWF', currencyId: 'id-rwf', paymentType: 'donation', donationId: 'd1' }));
    await press('paid'); expect(host.querySelector('.gv-done')).not.toBeNull(); expect(host.querySelector('[data-pay]')).toBeNull();
  });
  it('is one gift when it is sent again, and another one when something changed', async () => {
    create.mockResolvedValueOnce({ success: false, error: 'Lost' }).mockResolvedValue({ success: true, data: { id: 'd2' } }); await show(); await press('Close the basket'); await name(); await press('Give RWF'); expect(host.querySelector('.gv-wrong')!.textContent).toContain('Nothing was charged');
    await press('Try again'); await press('leave'); await press('Give RWF'); const keys = create.mock.calls.map(([x]) => x.idempotencyKey); expect(new Set(keys).size).toBe(1); expect(keys).toHaveLength(3);
    await press('leave'); await press('Change the gift'); await press('1,000'); await press('Close the basket'); await press('Give RWF 1,000'); expect(create.mock.calls[3][0].idempotencyKey).not.toBe(keys[0]);
  });
  it('asks for a name and an email, unless somebody wants to stay unknown', async () => {
    create.mockResolvedValue({ success: true, data: { id: 'd3' } }); await show(); await press('Close the basket'); await press('Give RWF'); expect(create).not.toHaveBeenCalled(); expect(host.querySelectorAll('.gv-field small')).toHaveLength(3);
    await act(async () => host.querySelector<HTMLInputElement>('.gv-anon input')!.click()); await press('Give RWF'); expect(create).toHaveBeenCalledWith(expect.objectContaining({ donorName: undefined, donorEmail: undefined }));
  });
  it('gives to the photographer of an event when it comes from one, without a purpose', async () => {
    event.mockResolvedValue({ success: true, data: { title: 'Ben & Raya' } }); create.mockResolvedValue({ success: true, data: { id: 'd4' } }); window.history.replaceState(null, '', '/user/donations?eventId=e9'); await show();
    expect(host.textContent).toContain('the photographer of Ben & Raya'); expect(host.querySelector('fieldset')).toBeNull(); await press('Close the basket'); await name(); await press('Give RWF'); expect(create).toHaveBeenCalledWith(expect.objectContaining({ eventId: 'e9', message: '' }));
  });
  it('speaks round numbers in other currencies, offers none without a rate, and takes an own amount as typed', async () => {
    create.mockResolvedValue({ success: true, data: { id: 'd5' } }); await show(); await act(async () => host.querySelector<HTMLButtonElement>('.gv-head .pk')!.click()); const rows = [...host.querySelectorAll<HTMLElement>('.gv-head [role=option]')];
    expect(rows.map((o) => o.querySelector('b')!.textContent)).toEqual(['RWF', 'USD', 'KES']); expect(rows.map((o) => o.querySelector('img')!.getAttribute('src'))).toEqual(['/flags/rw.svg', '/flags/us.svg', '/flags/ke.svg']);
    await act(async () => rows[1].click()); expect([...host.querySelectorAll('.gv-sums button')].map((b) => b.textContent)).toEqual(['1', '1.5', '3', '7']); await fill('.gv-field input', '12,505'); expect(host.querySelector<HTMLInputElement>('.gv-field input')!.value).toBe('12.50'); await press('Close the basket with $12.5');
  });
});

describe('the basket', () => {
  it('grows with the gift, has a pattern for each purpose, and never more than a whole one', () => { expect(woven(0)).toBe(0); expect(woven(1000)).toBeLessThan(woven(5000)); expect(woven(1e9)).toBe(1); expect(PATTERNS).toHaveLength(GIVE_COPY.en.causes.length); expect([137, 3.4, .68, 1e6].map(round)).toEqual([150, 3, 1, 1e6]); });
});

describe('its words', () => {
  it('claim no help we cannot show, in three languages', () => {
    const shape = (x: unknown): unknown => (Array.isArray(x) ? x.map(shape) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, shape(v)])) : typeof x);
    for (const l of ['en', 'fr', 'es'] as const) { expect(shape(GIVE_COPY[l])).toEqual(shape(GIVE_COPY.en)); expect(JSON.stringify(GIVE_COPY[l])).not.toMatch(/[–—]|\d+\+|thousand|milliers|miles de|donors?\b|last hour|tax|amoria connek/i); const m = giveMetadata(l); expect(m.alternates).toEqual(alternates('/user/donations', l)); expect(isServerPage((l === 'en' ? '' : `/${l}`) + '/user/donations')).toBe(true); expect(String(m.title).length).toBeLessThan(62); expect(String(m.description).length).toBeLessThan(172); }
    for (const f of ['offer.webp', 'weave.webp']) expect(fs.existsSync(`public/give/${f}`)).toBe(true);
  });
});
