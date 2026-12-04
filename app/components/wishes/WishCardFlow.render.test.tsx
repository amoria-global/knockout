import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WishCardFlow, previewUrl, sampleUrl, wishCardError } from './WishCardFlow';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const CAT = {
  action: 1,
  data: {
    caption: 'Wedding Wishes',
    defaultTemplate: 'wedding.ribbon-gold',
    tabs: [{ key: 'recommended', label: 'Recommended' }, { key: 'elegant', label: 'Elegant' }, { key: 'classic', label: 'Classic' }, { key: 'modern', label: 'Modern' }],
    templates: [
      { id: 'wedding.ribbon-gold', tab: 'classic', label: 'Gold ribbon', recommended: true },
      { id: 'wedding.ribbon-ivory', tab: 'classic', label: 'Ivory and gold', recommended: false },
      { id: 'wedding.floral-rose', tab: 'elegant', label: 'Rose florals', recommended: true },
      { id: 'wedding.navy-gold', tab: 'modern', label: 'Navy and gold', recommended: true },
    ],
  },
};

let root: Root;
let host: HTMLDivElement;
const fetchMock = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  fetchMock.mockReset();
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    if (String(url).endsWith('/wish-cards/templates')) return Promise.resolve({ json: async () => CAT });
    if (init?.method === 'POST') return Promise.resolve({ json: async () => ({ action: 1, message: 'Wish sent' }) });
    return Promise.resolve({ json: async () => ({}) });
  });
  vi.stubGlobal('fetch', fetchMock);
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); vi.unstubAllGlobals(); });

const flush = async () => { await act(async () => { await Promise.resolve(); await Promise.resolve(); }); };
const click = async (el: Element | null | undefined) => { await act(async () => { (el as HTMLElement).click(); }); };

describe('WishCardFlow', () => {
  it('goes from the designs to the preview to sent, and Send Another Wish returns to writing', async () => {
    const onAnother = vi.fn();
    const onSent = vi.fn();
    await act(async () => root.render(<WishCardFlow eventId="e1" name="Joel Ma" message="Happy wedding day" visibility="public" getFingerprint={async () => 'fp'} onClose={() => undefined} onSent={onSent} onAnother={onAnother} />));
    await flush();
    expect(host.textContent).toContain('Choose a Card Format');
    // Recommended shows the three recommended designs
    expect(host.querySelectorAll('.wcf-card')).toHaveLength(3);
    // another tab filters
    await click([...host.querySelectorAll('.wcf-tab')].find((b) => b.textContent === 'Classic'));
    expect(host.querySelectorAll('.wcf-card')).toHaveLength(2);
    await click([...host.querySelectorAll('.wcf-tab')].find((b) => b.textContent === 'Recommended'));

    await click(host.querySelector('.wcf-card'));
    await act(async () => { vi.advanceTimersByTime(400); });
    expect(host.textContent).toContain('Preview Your Wish Card');
    const img = host.querySelector('.wcf-preview img') as HTMLImageElement;
    expect(img.getAttribute('src')).toContain('/wish-cards/preview?template=wedding.ribbon-gold&name=Joel%20Ma&message=Happy%20wedding%20day');

    // the send button waits for the picture
    const sendBtn = () => [...host.querySelectorAll('button')].find((b) => b.textContent?.includes('Send Wish Card')) as HTMLButtonElement;
    expect(sendBtn().disabled).toBe(true);
    await act(async () => { img.dispatchEvent(new Event('load')); });
    await click(sendBtn());
    await flush();
    const post = fetchMock.mock.calls.find((c) => c[1]?.method === 'POST');
    expect(JSON.parse(post![1].body)).toMatchObject({ name: 'Joel Ma', message: 'Happy wedding day', visibility: 'public', template: 'wedding.ribbon-gold', deviceFingerprint: 'fp' });
    expect(onSent).toHaveBeenCalled();
    expect(host.textContent).toContain('Your Wish Card has been sent!');
    expect(host.textContent).toContain('appear on the event screen and live stream');

    await click([...host.querySelectorAll('button')].find((b) => b.textContent?.includes('Send Another Wish')));
    expect(onAnother).toHaveBeenCalled();
  });

  it('shows the server reason and stays on the preview when sending fails', async () => {
    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (String(url).endsWith('/wish-cards/templates')) return Promise.resolve({ json: async () => CAT });
      if (init?.method === 'POST') return Promise.resolve({ json: async () => ({ action: 0, message: 'Wishes are closed for this event' }) });
      return Promise.resolve({ json: async () => ({}) });
    });
    await act(async () => root.render(<WishCardFlow eventId="e1" name="A" message="Hi" visibility="private" getFingerprint={async () => 'fp'} onClose={() => undefined} onAnother={() => undefined} />));
    await flush();
    await click(host.querySelector('.wcf-card'));
    await act(async () => { vi.advanceTimersByTime(400); });
    await act(async () => { host.querySelector('.wcf-preview img')!.dispatchEvent(new Event('load')); });
    await click([...host.querySelectorAll('button')].find((b) => b.textContent?.includes('Send Wish Card')));
    await flush();
    expect(host.textContent).toContain('Wishes are closed for this event.');
    expect(host.textContent).toContain('Preview Your Wish Card');
    expect(host.textContent).toContain('Private cards are only seen by the host');
  });

  it('builds picture addresses and error wording', () => {
    expect(sampleUrl('e1', 'wedding.navy-gold')).toContain('/wish-cards/sample?template=wedding.navy-gold&w=420');
    expect(previewUrl('e1', 't', 'A B', 'x&y')).toContain('name=A%20B&message=x%26y');
    expect(wishCardError('You are sending too fast, rate limit')).toContain('too quickly');
    expect(wishCardError('')).toContain('Could not send');
  });
});
