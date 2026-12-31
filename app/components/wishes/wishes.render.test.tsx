import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hostRows } from '@/lib/events/hostRows';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@/lib/live/qr', () => ({ qrDataUrl: async () => 'data:image/png;base64,AAAA', downloadQr: vi.fn(), wishLink: (id: string) => `https://connekyt.com/wish/${id}` }));
vi.mock('@/lib/fingerprint', () => ({ getDeviceId: async () => 'fp' }));
vi.mock('next/dynamic', () => ({ default: () => () => null }));
const fetchEvent = vi.fn();
vi.mock('@/app/components/navbar', () => ({ default: () => null }));
vi.mock('@/lib/seo/seo', () => ({
  absUrl: (u?: string) => u,
  fetchEventForSeo: (...a: unknown[]) => fetchEvent(...a),
  SITE_NAME: 'Amoria Connekyt',
  SITE_URL: 'https://connekyt.com',
}));

import { Naming } from '@/lib/wishes/Say';
import Table from '@/app/wishes/Table';
import { EventWhenCard, HostedByCard } from './EventCards';
import WishPage, { generateMetadata } from '@/app/wish/[id]/page';

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});
const render = (el: React.ReactElement) => act(() => root.render(el));
const tab = (t: string) => [...host.querySelectorAll('.wt [role="tab"]')].find((b) => b.querySelector('b')?.textContent === t) as HTMLButtonElement;
const EVENT = { id: 'e1', title: 'Bible Revival', day: 'Fri, 27 Nov 2026' };
const button = (t: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === t) as HTMLButtonElement;
const nameBox = () => host.querySelector('.wt input[type="text"]') as HTMLInputElement;

describe('the table where a wish is made', () => {
  it('has the card first, then the camera, then the envelope with the code and every way to share', async () => {
    render(<Table event={EVENT} />);
    expect(tab('Write a card').getAttribute('aria-selected')).toBe('true');
    expect(nameBox()).toBeTruthy();
    await act(async () => tab('Record a video').click());
    expect(button('Open the camera')).toBeTruthy();
    await act(async () => tab('Invite loved ones').click());
    expect(host.textContent).toContain("Some of the people you love can't be here.");
    expect(host.querySelector('img[alt="QR code of the wish link"]')).toBeTruthy();
    for (const label of ['Share the link', 'Copy the link', 'Save the QR code']) expect(button(label), label).toBeTruthy();
    expect(host.querySelector('a[href^="https://wa.me/"]')).toBeTruthy();
    expect(nameBox()).toBeNull();
  });

  it('has no hearts, crowns or envelopes at an event that is no wedding, in every language', async () => {
    render(<Naming event={{ title: 'Share moments with a brand' }}><Table event={EVENT} /></Naming>);
    expect(host.querySelector('.wt')!.getAttribute('data-look')).toBe('light');
    expect(host.querySelector('#wt-title')!.textContent).toBe('Share your moment');
    await act(async () => tab('Record a video').click());
    expect(host.querySelector('.wt-phone video')?.getAttribute('poster')).toBe('/wishes/friends.webp');
    await act(async () => tab('Invite others').click());
    expect(host.querySelector('.wt-pass img[alt="QR code of the moment link"]')).toBeTruthy();
    expect(host.querySelector('.wt-env, .wt-seal')).toBeNull();
    const { wishWords } = await import('@/app/wishes/copy'), said = (o: unknown): string => (typeof o === 'string' ? o : o && typeof o === 'object' ? Object.values(o).map(said).join(' | ') : '');
    for (const l of ['en', 'fr', 'es']) for (const look of ['light', 'calm'] as const) expect(said(wishWords(l, true, look)), l + look).not.toMatch(/\blove|heart\b|crown|rose|amour|cœur|couronne|cariño|corazón|corona|\bwish/i);
  });

  it('asks for a memory at a farewell and shows nobody who laughs', async () => {
    render(<Naming event={{ title: 'Burial of Mama' }}><Table event={{ ...EVENT, photo: 'https://cdn.example/c.jpg' }} start="video" /></Naming>);
    expect(host.querySelector('#wt-title')!.textContent).toBe('Share a memory');
    expect(host.querySelector('.wt-phone video')).toBeNull();
    expect(host.querySelector('.wt-phone img')).toBeTruthy();
  });

  it('says what is missing, and does not open the camera without a name', async () => {
    try { localStorage.clear(); } catch {}
    render(<Table event={EVENT} start="video" />);
    await act(async () => button('Open the camera').click());
    expect(host.querySelector('[role="alert"]')!.textContent).toBe('Please write your name first.');
    expect(document.activeElement).toBe(nameBox());
  });

  it('speaks three languages with the same words in each', async () => {
    const { WISH_WORDS } = await import('@/app/wishes/copy');
    const keys = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keys(v).map((x) => `${k}.${x}`) : [k])).sort();
    expect(keys(WISH_WORDS.fr)).toEqual(keys(WISH_WORDS.en));
    expect(keys(WISH_WORDS.es)).toEqual(keys(WISH_WORDS.en));
  });
});

describe('EventWhenCard', () => {
  it('shows the date, the time with its timezone and an Add to calendar link built from the event date', () => {
    render(<EventWhenCard event={{ eventDate: '2026-11-27', startTime: '16:11' }} title="Bible Revival" location="Kigali" />);
    expect(host.textContent).toContain('Fri, 27 Nov 2026');
    expect(host.textContent).toContain('4:11 PM · Kigali time (CAT)');
    const a = host.querySelector('a') as HTMLAnchorElement;
    expect(a.textContent).toBe('Add to calendar');
    expect(new URL(a.href).searchParams.get('dates')).toBe('20261127T141100Z/20261127T161100Z');
  });
});

describe('HostedByCard', () => {
  it('is one row with both role chips when organizer and photographer are the same user id', () => {
    render(<HostedByCard rows={hostRows({ creator: { id: 'u1', firstName: 'Joseph', lastName: 'Maranatha' }, photographerId: 'u1', photographerName: 'Joseph Maranatha' })} />);
    expect(host.querySelectorAll('.wm-host')).toHaveLength(1);
    expect(host.textContent).toContain('ORGANIZER');
    expect(host.textContent).toContain('PHOTOGRAPHER');
    expect((host.querySelector('a.wm-host') as HTMLAnchorElement).href).toContain('/user/photographers/view-profile?id=u1');
  });

  it('is two rows in one card for different users, even with the same name', () => {
    render(<HostedByCard rows={hostRows({ creator: { id: 'u1', firstName: 'Eric', lastName: 'M' }, photographerId: 'u2', photographerName: 'Eric M' })} />);
    expect(host.querySelectorAll('section')).toHaveLength(1);
    expect(host.querySelectorAll('.wm-host')).toHaveLength(2);
  });
});

describe('the wish page', () => {
  const ev = { id: 'e1', title: 'Bible Revival Conference', eventDate: '2999-11-27', startTime: '16:11', eventStatus: 'PUBLISHED', eventPhoto: 'https://cdn.example/c.jpg' };
  const page = async (from?: string) => renderToStaticMarkup(await WishPage({ params: Promise.resolve({ id: 'e1' }), searchParams: Promise.resolve(from === undefined ? {} : { from }) }));

  it('speaks of wishes at a wedding only', async () => {
    fetchEvent.mockResolvedValue({ ...ev, title: 'Aline & Eric', eventCategory: { name: 'Wedding' } });
    const { generateMetadata } = await import('@/app/wish/[id]/page');
    expect((await generateMetadata({ params: Promise.resolve({ id: 'e1' }) })).title).toBe('Send a wish · Aline & Eric');
  });

  it('sets the rich preview: the cover as og:image, "Share a moment · <title>" and the heartfelt line', async () => {
    fetchEvent.mockResolvedValue(ev);
    const m = await generateMetadata({ params: Promise.resolve({ id: 'e1' }) });
    expect(m.title).toBe('Share a moment · Bible Revival Conference');
    expect(m.openGraph?.title).toBe('Share a moment · Bible Revival Conference');
    expect(m.openGraph?.description).toContain("Some of the people you love can't be here.");
    expect(m.openGraph?.images).toEqual([{ url: 'https://cdn.example/c.jpg' }]);
    expect((m.twitter as { card: string }).card).toBe('summary_large_image');
  });

  it('shows the cover, title, date and the form, and the invited line only for a usable name', async () => {
    fetchEvent.mockResolvedValue(ev);
    const html = await page('Grace');
    expect(html).toContain('src="https://cdn.example/c.jpg"');
    expect(html).toContain('Bible Revival Conference');
    expect(html).toContain('Wednesday, 27 November 2999 · 4:11 PM');
    expect(html).toContain('Grace invited you to share a moment for this event.');
    expect(html).toContain('id="wishes"');
    expect(await page('<>')).not.toContain('invited you');
    expect(await page()).not.toContain('invited you');
  });

  it('closes for an ended event, keeping the cover and title, and for an unpublished one, showing nothing about it', async () => {
    fetchEvent.mockResolvedValue({ ...ev, eventDate: '2020-01-01', eventStatus: 'COMPLETED' });
    const ended = await page();
    expect(ended).toContain('Moments for this event are closed');
    expect(ended).toContain('Bible Revival Conference');
    expect(ended).not.toContain('id="wishes"');
    expect(ended).toContain('View event');

    fetchEvent.mockResolvedValue(null);
    const gone = await page();
    expect(gone).toContain('Wishes for this event are closed');
    expect(gone).not.toContain('Bible Revival');
    const m = await generateMetadata({ params: Promise.resolve({ id: 'e1' }) });
    expect(m.openGraph?.images).toBeUndefined();
  });
});

import { WishInvitesField } from './WishInvitesField';

const setValue = (el: Element, v: string) => {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
};

describe('WishInvitesField', () => {
  it('has nothing selected on a new event, and the question, helper and required marker', () => {
    render(<WishInvitesField value={null} onChange={() => {}} />);
    expect(host.textContent).toContain('Wish invites');
    expect(host.textContent).toContain('Allow viewers to invite friends and family to send message and video wishes?');
    expect(host.textContent).toContain("When enabled, viewers can share a link or QR code so loved ones who can't attend can send their wishes too.");
    const radios = [...host.querySelectorAll('input[type="radio"]')] as HTMLInputElement[];
    expect(radios).toHaveLength(2);
    expect(radios.some((r) => r.checked)).toBe(false);
    expect(host.querySelector('fieldset')?.getAttribute('aria-required')).toBe('true');
  });

  it('is a radio group, reports the choice, and shows the saved value when editing', () => {
    const onChange = vi.fn();
    render(<WishInvitesField value={false} onChange={onChange} />);
    const [enable, disable] = [...host.querySelectorAll('input[type="radio"]')] as HTMLInputElement[];
    expect(disable.checked).toBe(true);
    expect(enable.name).toBe(disable.name);
    act(() => enable.click());
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('links its error to the group so it is announced', () => {
    render(<WishInvitesField value={null} onChange={() => {}} error="Choose whether viewers can invite others" />);
    const group = host.querySelector('fieldset')!;
    const err = host.querySelector('[role="alert"]')!;
    expect(err.textContent).toContain('Choose whether viewers can invite others');
    expect(group.getAttribute('aria-describedby')).toBe(err.id);
    expect(group.getAttribute('aria-invalid')).toBe('true');
  });
});

describe('Wish invites on the event page card', () => {
  it('disabled: a card or a video, no envelope and no heartfelt line', () => {
    render(<Table event={EVENT} invites={false} />);
    expect(host.querySelectorAll('.wt [role="tab"]')).toHaveLength(2);
    expect(host.textContent).not.toContain('Invite loved ones');
    expect(host.textContent).not.toContain("Some of the people you love can't be here.");
    expect(nameBox()).toBeTruthy();
    expect(tab('Record a video')).toBeTruthy();
  });

  it('a shared link to an event whose host switched invites off says so', async () => {
    fetchEvent.mockResolvedValue({ id: 'e1', title: 'Bible Revival', eventDate: '2999-11-27', startTime: '16:11', eventStatus: 'PUBLISHED', allowWishInvites: false });
    const html = renderToStaticMarkup(await WishPage({ params: Promise.resolve({ id: 'e1' }), searchParams: Promise.resolve({}) }));
    expect(html).toContain('The host has turned off moment invites for this event.');
    expect(html).not.toContain('id="wishes"');
  });
});

describe('wishes are sent with or without the invite marker', () => {
  const CAT = { action: 1, data: { caption: 'Wishes', defaultTemplate: 'general.ribbon-gold', tabs: [{ key: 'recommended', label: 'Recommended' }], templates: [{ id: 'general.ribbon-gold', tab: 'classic', label: 'Gold ribbon', recommended: true }] } };
  const send = async (via?: 'invite') => {
    try { localStorage.clear(); } catch {}
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => ({ json: async () => (init?.method === 'POST' ? { action: 1 } : CAT) }) as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);
    render(<Table event={EVENT} via={via} />);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    setValue(nameBox(), 'Grace');
    expect(host.querySelector('input[type="email"]')).toBeNull();
    setValue(host.querySelector('textarea')!, 'Congratulations');
    // The design that lies in front is chosen already, so the finished card is what opens.
    await act(async () => button('See my card').click());
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    await act(async () => { host.querySelector('.wcf-preview img')!.dispatchEvent(new Event('load')); });
    await act(async () => button('Send this card').click());
    await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
    vi.unstubAllGlobals();
    const post = fetchMock.mock.calls.find((c) => (c[1] as RequestInit | undefined)?.method === 'POST')!;
    return JSON.parse((post[1] as { body: string }).body) as Record<string, unknown>;
  };

  it("the wish page's form sends the card via=invite", async () => {
    expect(await send('invite')).toMatchObject({ via: 'invite', message: 'Congratulations', template: 'general.ribbon-gold', visibility: 'public' });
  });

  it("a viewer's own wish from the event page sends a card and no marker", async () => {
    const body = await send();
    expect(host.textContent).toContain('Your card is on its');
    expect(body).not.toHaveProperty('via');
    expect(body).toMatchObject({ template: 'general.ribbon-gold' });
  });
});

describe('the card message is never lost', () => {
  const CAT = { action: 1, data: { caption: 'Wishes', defaultTemplate: 'general.ribbon-gold', tabs: [{ key: 'recommended', label: 'Recommended' }], templates: [{ id: 'general.ribbon-gold', tab: 'classic', label: 'Gold ribbon', recommended: true }] } };
  const open = async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => CAT }) as unknown as Response));
    try { localStorage.clear(); } catch {}
    render(<Table event={{ ...EVENT, id: 'e9' }} />);
    setValue(nameBox(), 'Grace');
    setValue(host.querySelector('textarea')!, 'Congratulations on your day');
    await act(async () => button('See my card').click());
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  };

  it('closing the card steps before sending keeps the message so it can be edited', async () => {
    await open();
    expect(host.querySelector('.wcf-sheet')).toBeTruthy();
    await act(async () => { (host.querySelector('.wcf .dg-x') as HTMLButtonElement).click(); });
    expect(host.querySelector('.wcf-sheet')).toBeNull();
    expect((host.querySelector('textarea') as HTMLTextAreaElement).value).toBe('Congratulations on your day');
    vi.unstubAllGlobals();
  });

  it('keeps an unfinished message for the event across a reload', () => {
    try { localStorage.setItem('wishDraft:e9', 'Half written'); } catch {}
    render(<Table event={{ ...EVENT, id: 'e9' }} />);
    expect((host.querySelector('textarea') as HTMLTextAreaElement).value).toBe('Half written');
    try { localStorage.clear(); } catch {}
  });
});

describe('ready-made lines for the card message', () => {
  const LINES = ['Congratulations on your wedding day!', 'Wishing you a lifetime of love and happiness.'];
  const stub = () => vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => ({ action: 1, data: { suggestions: LINES, templates: [], tabs: [] } }) }) as unknown as Response));
  const flushAll = async () => { await act(async () => { await Promise.resolve(); await Promise.resolve(); }); };
  const chips = () => [...host.querySelectorAll('.wt-ideas button')] as HTMLButtonElement[];
  const box = () => host.querySelector('textarea') as HTMLTextAreaElement;

  it('shows the lines the server picked for the event and fills the box on a tap', async () => {
    stub();
    try { localStorage.clear(); } catch {}
    render(<Table event={{ ...EVENT, id: 'e7' }} />);
    await flushAll();
    expect(host.textContent).toContain('Need words? Take these.');
    expect(chips().map((c) => c.textContent)).toEqual(LINES);
    await act(async () => chips()[0].click());
    expect(box().value).toBe(LINES[0]);
    // another suggestion replaces it instead of stacking
    await act(async () => chips()[1].click());
    expect(box().value).toBe(LINES[1]);
    vi.unstubAllGlobals();
    try { localStorage.clear(); } catch {}
  });

  it('adds after the words the guest typed and keeps them', async () => {
    stub();
    try { localStorage.clear(); } catch {}
    render(<Table event={{ ...EVENT, id: 'e7' }} />);
    await flushAll();
    setValue(box(), 'Grace and Paul, we love you.');
    await act(async () => chips()[0].click());
    expect(box().value).toBe('Grace and Paul, we love you. Congratulations on your wedding day!');
    vi.unstubAllGlobals();
    try { localStorage.clear(); } catch {}
  });

  it('shows no chips when the lines cannot load, and the box still works', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    render(<Table event={{ ...EVENT, id: 'e7' }} />);
    await flushAll();
    expect(host.querySelector('.wt-ideas')).toBeNull();
    expect(box()).toBeTruthy();
    vi.unstubAllGlobals();
  });
});

