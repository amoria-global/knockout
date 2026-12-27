import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const quote = vi.fn();
vi.mock('@/lib/APIs/public/free-album-unlock/route', async () => {
  const actual = await vi.importActual<typeof import('@/lib/APIs/public/free-album-unlock/route')>('@/lib/APIs/public/free-album-unlock/route');
  return { ...actual, getFreeAlbumUnlockQuote: (...a: unknown[]) => quote(...a) };
});
vi.mock('../providers/LanguageProvider', () => ({ useLanguage: () => ({ locale: 'en' }) }));
vi.mock('./XentriPayModal', () => ({
  default: (p: { isOpen: boolean; paymentType: string; unlockCode?: string; onSuccess: (r: string) => void }) =>
    p.isOpen ? (
      <div data-testid="modal" data-type={p.paymentType} data-code={p.unlockCode}>
        <button data-testid="paid" onClick={() => p.onSuccess('REF')}>paid</button>
      </div>
    ) : null,
}));

import FreeAlbumUnlockCard from './FreeAlbumUnlockCard';

let container: HTMLDivElement;
let root: Root;
const onUnlocked = vi.fn();
const flush = async () => { await act(async () => { await Promise.resolve(); await Promise.resolve(); }); };
const mount = async (message: string) => {
  await act(async () => { root.render(<FreeAlbumUnlockCard code="123456" message={message} onUnlocked={onUnlocked} />); });
  await flush();
};

beforeEach(() => {
  quote.mockReset(); onUnlocked.mockReset();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(async () => { await act(async () => { root.unmount(); }); container.remove(); });

describe('the unlock card for an archived free album', () => {
  it('shows nothing for an error that is not about archiving, and does not even ask the price', async () => {
    await mount('Invalid invite code');
    expect(container.textContent).toBe('');
    expect(quote).not.toHaveBeenCalled();
  });

  it('shows nothing when the album cannot be unlocked', async () => {
    quote.mockResolvedValue({ success: false, error: "This album can't be unlocked." });
    await mount('This album is archived');
    expect(container.textContent).toBe('');
  });

  it('shows the fee the server quoted and opens the payment for that album code', async () => {
    quote.mockResolvedValue({ success: true, data: { fee: 5000, currency: 'RWF' } });
    await mount('This album is archived. Unlock it to open it again.');
    expect(quote).toHaveBeenCalledWith('123456');
    expect(container.textContent).toContain('Open it for');
    expect(container.textContent).toContain('RWF');
    await act(async () => { (container.querySelector('button.ln-btn') as HTMLButtonElement).click(); });
    const modal = container.querySelector('[data-testid="modal"]') as HTMLElement;
    expect(modal.dataset.type).toBe('free_album_unlock');
    expect(modal.dataset.code).toBe('123456');
  });

  it('opens the album again only once the payment settled', async () => {
    quote.mockResolvedValue({ success: true, data: { fee: 5000, currency: 'RWF' } });
    await mount('This album is archived');
    await act(async () => { (container.querySelector('button.ln-btn') as HTMLButtonElement).click(); });
    expect(onUnlocked).not.toHaveBeenCalled();
    await act(async () => { (container.querySelector('[data-testid="paid"]') as HTMLButtonElement).click(); });
    expect(onUnlocked).toHaveBeenCalledTimes(1);
  });
});
