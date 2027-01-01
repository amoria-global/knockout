import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HELP_PATHS, TOPICS } from '@/lib/help/paths';
import { alternates, localPath } from '@/lib/i18n/paths';
import { isServerPage } from '@/lib/seo/serverPages';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const faqs = vi.fn(), post = vi.fn(async () => ({ success: true }));
vi.mock('@/lib/APIs/public', () => ({ getFAQs: () => faqs() }));
vi.mock('@/lib/api/client', () => ({ apiClient: { post: (...a: unknown[]) => post(...(a as [])) } }));
vi.mock('../providers/LanguageProvider', () => ({ useLanguage: () => ({ locale: 'en' }) }));
vi.mock('../components/navbar', () => ({ default: () => null }));
vi.mock('../components/footer', () => ({ default: () => null }));
vi.mock('./lights', () => ({ buildLights: () => null }));
import { takeNote } from '../hall/note';
import { ANSWERS, PLACE } from './answers';
import Center from './Center';
import { HELP_COPY } from './copy';
import { LIVE_GUIDE } from './live';
import { search } from './search';
import { centerMetadata, topicMetadata, waysMetadata } from './server';
import { fromTeam } from './team';
import TopicPage from './Topic';
import { whereTo } from './where';

let host: HTMLDivElement, root: Root;
beforeEach(() => {
  faqs.mockResolvedValue({ success: true, data: [] }); post.mockClear(); sessionStorage.clear(); window.history.replaceState(null, '', '/user/help-center'); window.scrollTo = vi.fn() as never;
  window.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
  globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof IntersectionObserver;
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); });
const type = (t: string) => act(async () => { const i = host.querySelector('input')!; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, t); i.dispatchEvent(new Event('input', { bubbles: true })); });
const press = (t: string) => act(async () => { [...host.querySelectorAll<HTMLElement>('button, a')].find((b) => b.textContent!.startsWith(t))!.click(); });
const first = (l: 'en' | 'fr' | 'es', t: string) => search(ANSWERS[l], t)[0]?.id;
const text = (x: unknown): string[] => (typeof x === 'string' ? [x] : typeof x === 'function' ? [String((x as (...a: unknown[]) => unknown)(3, 4))] : x && typeof x === 'object' ? Object.values(x).flatMap(text) : []);

describe('the answers', () => {
  it('stand in the three languages, each once, and every subject has some', () => {
    expect(new Set(PLACE.map(([id]) => id)).size).toBe(PLACE.length);
    for (const l of ['en', 'fr', 'es'] as const) { expect(ANSWERS[l]).toHaveLength(PLACE.length); for (const a of ANSWERS[l]) { expect(a.q.length, `${l} ${a.id}`).toBeGreaterThan(8); expect(a.a.length, `${l} ${a.id}`).toBeGreaterThan(20); } for (const t of TOPICS) expect(ANSWERS[l].filter((a) => a.topic === t).length).toBeGreaterThan(4); }
  });
  it('claim nothing the platform does not do', () => {
    for (const l of ['en', 'fr', 'es'] as const) expect([...text(ANSWERS[l]), ...text(HELP_COPY[l]), ...text(LIVE_GUIDE[l])].join(' ')).not.toMatch(/[–—]|24\/7|live chat|backup code|soc 2|satisfaction guarantee|48 hours before|american express|insur|98 ?%|amoria connek/i);
  });
  it('tell the same rules in the three languages', () => {
    const numbers = (s: string) => [...s.matchAll(/\d+/g)].map((m) => m[0]).sort();
    for (const a of ANSWERS.en) for (const l of ['fr', 'es'] as const) expect(numbers(ANSWERS[l].find((x) => x.id === a.id)!.a), `${l} ${a.id}`).toEqual(numbers(a.a));
  });
  it('the guide for hosts has every step in the three languages', () => { for (const l of ['fr', 'es'] as const) for (const k of ['steps', 'encoder', 'tip', 'problem'] as const) expect(LIVE_GUIDE[l][k]).toHaveLength(LIVE_GUIDE.en[k].length); });
});

describe('the search', () => {
  it('understands people who do not know our words', () => {
    expect(first('en', 'refund')).toBe('refund'); expect(first('en', 'I paid and nothing happened')).toBe('paid-nothing'); expect(first('en', 'momo charged me twice')).toBe('paid-nothing'); expect(first('en', 'scam')).toBe('asks-code');
    expect(first('en', 'forgot pasword')).toBe('password'); expect(first('en', 'where are my pictures')).toBe('find-photos'); expect(first('en', 'otp')).toBe('code');
    expect(first('fr', 'remboursement')).toBe('refund'); expect(first('fr', 'mot de passe oublie')).toBe('password'); expect(first('es', 'devolucion')).toBe('refund'); expect(first('es', 'contrasena')).toBe('password');
  });
  it('says so when it has nothing', () => { expect(search(ANSWERS.en, 'zebra crossing')).toEqual([]); expect(search(ANSWERS.en, '   ')).toEqual([]); expect(search(ANSWERS.en, '(((')).toEqual([]); });
});

describe('the help center', () => {
  it('opens an answer, sends a vote the server knows, and takes the question along to a person', async () => {
    faqs.mockResolvedValue({ success: true, data: [{ id: 'f1', question: 'Can I cancel?', answer: 'Yes, you can cancel or reschedule up to 48 hours before the event.', category: 'Booking' }] });
    await act(async () => root.render(<Center />)); await press('Can I cancel my booking?');
    expect(host.querySelector('.hq-card h2')!.textContent).toBe('Can I cancel my booking?'); expect(window.location.hash).toBe('#cancel'); expect(host.textContent).not.toContain('48 hours before the event');
    await press('Not yet'); expect(post).toHaveBeenCalledWith('/api/remote/public/faqs/f1/vote', { vote: 'no' }, expect.anything());
    await press('Ask the team'); expect(takeNote()).toEqual({ subject: 'Can I cancel my booking?', message: '' });
  });
  it('carries what was typed when there is no answer', async () => { await act(async () => root.render(<Center />)); await type('zebra crossing'); expect(host.querySelector('.hq-none')).not.toBeNull(); await press('Ask the team'); expect(takeNote()!.subject).toBe('zebra crossing'); });
  it('opens the answer another page links to', async () => { window.history.replaceState(null, '', '/user/help-center#refund'); await act(async () => root.render(<Center />)); expect(host.querySelector('.hq-card h2')!.textContent).toBe('How do I get my money back?'); });
  it('shows what the team adds, and not the old answers ours replace', () => {
    const f = (answer: string, category = 'Payment') => ({ id: answer.slice(0, 3), question: 'Q', answer, category });
    expect(fromTeam([f('We accept mobile money (MTN, Airtel), bank transfers, and cards.'), f('Something new')]).map((a) => [a.a, a.topic])).toEqual([['Something new', 'payment']]);
  });
});

describe('the subject pages', () => {
  it('print every answer, and the live guide stands with the technical help', async () => {
    for (const t of TOPICS) { await act(async () => root.render(<TopicPage key={t} topic={t} />)); expect(host.querySelectorAll('.hq-list article')).toHaveLength(ANSWERS.en.filter((a) => a.topic === t).length); expect(host.querySelectorAll('h1')).toHaveLength(1); expect(!!host.querySelector('#live')).toBe(t === 'technical-support'); }
  });
  it('have an address in each language, and every link stays in it', () => {
    for (const l of ['en', 'fr', 'es'] as const) {
      for (const [m, p] of [[centerMetadata(l), '/user/help-center'], [waysMetadata(l), '/user/help/payment-methods'], ...TOPICS.map((t) => [topicMetadata(t, l), `/user/help/${t}`] as const)] as const) {
        expect(HELP_PATHS).toContain(p); expect(m.alternates).toEqual(alternates(p, l)); expect(isServerPage(localPath(p, l)), localPath(p, l)).toBe(true); expect(String(m.title).length, `${l} ${p}`).toBeLessThan(62); expect(String(m.description).length, `${l} ${p}`).toBeLessThan(172);
      }
      expect(whereTo('live', l)).toBe(`${l === 'en' ? '' : `/${l}`}/user/help/technical-support#live`);
    }
  });
});

describe('an answer that the User Guide shows', () => {
  it('leads to its tour, in the visitor’s language, and every tour exists', async () => {
    const { shownAt } = await import('./where'), { isTour } = await import('../guide/tours');
    expect(shownAt('book', 'en')).toBe('/user/guide#book'); expect(shownAt('withdraw', 'fr')).toBe('/fr/user/guide#payout'); expect(shownAt('fees', 'en')).toBeNull();
    const { ANSWERS } = await import('./answers'); for (const a of ANSWERS.en) { const to = shownAt(a.id, 'es'); if (to) expect(isTour(to.split('#')[1])).toBe(true); }
  });
});
