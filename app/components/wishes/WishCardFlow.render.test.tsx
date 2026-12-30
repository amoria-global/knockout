import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WishCardFlow, previewUrl, sampleUrl, wishCardError } from './WishCardFlow';

vi.mock('@/lib/imageQuality', () => ({
  screenImages: async (files: File[]) => (files[0].name === 'tiny.jpg'
    ? { ok: [], rejected: [{ name: 'tiny.jpg', width: 400, height: 300 }], message: '1 photo not added, resolution too low: tiny.jpg (400x300).' }
    : { ok: files, rejected: [], message: null }),
}));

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
    expect(host.textContent).toContain('Choose your card');
    // Recommended shows the three recommended designs
    expect(host.querySelectorAll('.wcf-card')).toHaveLength(3);
    // another tab filters
    await click([...host.querySelectorAll('.wcf-tab')].find((b) => b.textContent === 'Classic'));
    expect(host.querySelectorAll('.wcf-card')).toHaveLength(2);
    await click([...host.querySelectorAll('.wcf-tab')].find((b) => b.textContent === 'For this event'));

    await click(host.querySelector('.wcf-card'));
    await act(async () => { vi.advanceTimersByTime(400); });
    expect(host.textContent).toContain('Your card');
    const img = host.querySelector('.wcf-preview img') as HTMLImageElement;
    expect(decodeURIComponent(img.getAttribute('src')!)).toContain('/wish-cards/preview?template=wedding.ribbon-gold&name=Joel%20Ma&message=Happy%20wedding%20day');

    // the send button waits for the picture
    const sendBtn = () => [...host.querySelectorAll('button')].find((b) => b.textContent?.includes('Send this card')) as HTMLButtonElement;
    expect(sendBtn().disabled).toBe(true);
    await act(async () => { img.dispatchEvent(new Event('load')); });
    await click(sendBtn());
    await flush();
    const post = fetchMock.mock.calls.find((c) => c[1]?.method === 'POST');
    expect(JSON.parse(post![1].body)).toMatchObject({ name: 'Joel Ma', message: 'Happy wedding day', visibility: 'public', template: 'wedding.ribbon-gold', deviceFingerprint: 'fp' });
    expect(onSent).toHaveBeenCalled();
    expect(host.textContent).toContain('Your card is on its way');
    expect(host.textContent).toContain('goes up on the event screen and the live stream');
    // The page clears the message once it is sent; the card that flies off still says what was written, not the sample words.
    await act(async () => root.render(<WishCardFlow eventId="e1" name="Joel Ma" message="" visibility="public" getFingerprint={async () => 'fp'} onClose={() => undefined} onSent={onSent} onAnother={onAnother} />));
    expect(decodeURIComponent(host.querySelector('.wcf-fly img')!.getAttribute('src')!)).toContain('message=Happy%20wedding%20day');

    await click([...host.querySelectorAll('button')].find((b) => b.textContent?.includes('Send another')));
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
    await click([...host.querySelectorAll('button')].find((b) => b.textContent?.includes('Send this card')));
    await flush();
    expect(host.textContent).toContain('Wishes are closed for this event.');
    expect(host.textContent).toContain('Your card');
    expect(host.textContent).toContain('Only the host will see this card.');
  });

  it('never puts a double slash in a picture address when the API address ends in one', () => {
    // Production's NEXT_PUBLIC_API_URL ends in "/", and the backend answers 400 to "//api/...": every design thumbnail showed a broken picture.
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://backend.connekyt.com/');
    try {
      expect(sampleUrl('e1', 'wedding.navy-gold')).toBe('https://backend.connekyt.com/api/remote/public/events/e1/wish-cards/sample?template=wedding.navy-gold&w=420');
      expect(previewUrl('e1', 't', 'A', 'b')).toMatch(/^https:\/\/backend\.connekyt\.com\/api\/remote\//);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('builds picture addresses and error wording', () => {
    expect(sampleUrl('e1', 'wedding.navy-gold')).toContain('/wish-cards/sample?template=wedding.navy-gold&w=420');
    expect(previewUrl('e1', 't', 'A B', 'x&y')).toContain('name=A%20B&message=x%26y');
    expect(wishCardError('You are sending too fast, rate limit')).toContain('very quick');
    expect(wishCardError('')).toContain('could not be sent');
  });

  const setFile = async (name: string) => {
    const input = host.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File([new Uint8Array([1, 2, 3])], name, { type: 'image/jpeg' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
    await flush();
  };
  const toPreview = async () => {
    await act(async () => root.render(<WishCardFlow eventId="e1" name="Joel Ma" message="Happy day" visibility="public" getFingerprint={async () => 'fp'} onClose={() => undefined} onAnother={() => undefined} />));
    await flush();
    await click(host.querySelector('.wcf-card'));
    await act(async () => { vi.advanceTimersByTime(400); });
  };

  it('lets the guest use their own photo on the card, and go back to the event photo', async () => {
    fetchMock.mockImplementation((url: string, init?: RequestInit) => {
      if (String(url).endsWith('/wish-cards/templates')) return Promise.resolve({ json: async () => CAT });
      if (String(url).endsWith('/wish-cards/photo')) return Promise.resolve({ json: async () => ({ action: 1, data: { photo: 'ph-1', url: 'https://b.test/uploads/wish/photos/ph-1.jpg' } }) });
      if (init?.method === 'POST') return Promise.resolve({ json: async () => ({ action: 1 }) });
      return Promise.resolve({ json: async () => ({}) });
    });
    await toPreview();
    expect(host.textContent).toContain('The photo on your card');
    expect(decodeURIComponent((host.querySelector('.wcf-preview img') as HTMLImageElement).getAttribute('src')!)).not.toContain('photo=');
    await setFile('us.jpg');
    expect(decodeURIComponent((host.querySelector('.wcf-preview img') as HTMLImageElement).getAttribute('src')!)).toContain('&photo=ph-1');
    expect(host.textContent).toContain('Your own photo is on it.');
    // send: the wish carries the photo
    await act(async () => { host.querySelector('.wcf-preview img')!.dispatchEvent(new Event('load')); });
    await click([...host.querySelectorAll('button')].find((b) => b.textContent?.includes('Send this card')));
    await flush();
    const post = fetchMock.mock.calls.find((c) => c[1]?.method === 'POST' && String(c[0]).endsWith('/wishes'));
    expect(JSON.parse(post![1].body)).toMatchObject({ template: 'wedding.ribbon-gold', photo: 'ph-1' });
  });

  it('goes back to the event photo on request', async () => {
    fetchMock.mockImplementation((url: string) => {
      if (String(url).endsWith('/wish-cards/templates')) return Promise.resolve({ json: async () => CAT });
      if (String(url).endsWith('/wish-cards/photo')) return Promise.resolve({ json: async () => ({ action: 1, data: { photo: 'ph-1', url: 'https://b.test/p.jpg' } }) });
      return Promise.resolve({ json: async () => ({}) });
    });
    await toPreview();
    await setFile('us.jpg');
    await click([...host.querySelectorAll('button')].find((b) => b.textContent === 'Use the event photo'));
    expect(decodeURIComponent((host.querySelector('.wcf-preview img') as HTMLImageElement).getAttribute('src')!)).not.toContain('photo=');
  });

  it('refuses a photo that is too small on the device, without uploading it', async () => {
    await toPreview();
    const before = fetchMock.mock.calls.length;
    await setFile('tiny.jpg');
    expect(host.textContent).toContain('resolution too low');
    expect(fetchMock.mock.calls.length).toBe(before);
  });

  it('shows the server reason when a photo is refused', async () => {
    fetchMock.mockImplementation((url: string) => {
      if (String(url).endsWith('/wish-cards/templates')) return Promise.resolve({ json: async () => CAT });
      if (String(url).endsWith('/wish-cards/photo')) return Promise.resolve({ json: async () => ({ action: 0, message: 'Please choose a JPEG, PNG or WebP photo' }) });
      return Promise.resolve({ json: async () => ({}) });
    });
    await toPreview();
    await setFile('us.jpg');
    expect(host.textContent).toContain('Please choose a JPEG, PNG or WebP photo');
  });
});

