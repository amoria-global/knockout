// @vitest-environment happy-dom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ checkEmail: vi.fn(), signup: vi.fn(), login: vi.fn(), push: vi.fn(), query: '', enter: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: m.push, replace: m.push }), useSearchParams: () => new URLSearchParams(m.query), usePathname: () => '/user/auth/signup' }));
vi.mock('@/lib/APIs/auth/check-email/route', () => ({ checkEmail: m.checkEmail }));
vi.mock('@/lib/APIs/auth/signup/route', () => ({ signup: m.signup }));
vi.mock('@/lib/APIs/auth/login/route', () => ({ login: m.login }));
vi.mock('@/lib/notifications/ToastProvider', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn(), isOnline: true }) }));
const auth = { login: m.enter, logout: vi.fn() };
vi.mock('@/app/providers/AuthProvider', () => ({ useAuth: () => auth }));
vi.mock('../components/navbar', () => ({ default: () => null }));
vi.mock('../components/PostLoginModal', () => ({ default: ({ isOpen }: { isOpen: boolean }) => (isOpen ? <p id="asked">where to</p> : null) }));
vi.mock('@/app/components/PostLoginModal', () => ({ default: ({ isOpen }: { isOpen: boolean }) => (isOpen ? <p id="asked">where to</p> : null) }));
vi.mock('../components/phone/InternationalPhoneInput', () => ({ default: ({ id, onChange }: { id: string; onChange: (v: unknown) => void }) => <button type="button" id={id} onClick={() => onChange({ nsn: '788123456', digits: '250788123456', isValid: true })}>number</button> }));

import { AuthPage } from '../pages/auth/login';
import { goodPassword } from './Parts';
import { kindOf } from './Yours';
import { mailboxOf, WORDS } from './words';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root, host: HTMLElement;
const $ = <T extends HTMLElement>(q: string) => host.querySelector<T>(q)!;
const type = async (q: string, v: string) => { const el = $<HTMLInputElement>(q); await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); }); };
const press = async (q: string | HTMLElement) => { await act(async () => { (typeof q === 'string' ? $(q) : q).click(); }); };
const send = async () => { await act(async () => { host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); }); };
const asked = () => $('fieldset:not([hidden])').dataset.ask;
const open = async (view: 'login' | 'signup', query = '') => { m.query = query; await act(async () => { root.render(<AuthPage initialView={view} />); }); };

beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); vi.clearAllMocks(); m.checkEmail.mockResolvedValue({ data: { action: 1 } }); m.signup.mockResolvedValue({ success: true, data: { customerId: 'c1' } }); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });

describe('joining, one question at a time', () => {
  it('begins with who somebody is, and asks for a name first', async () => {
    await open('signup');
    expect(host.querySelectorAll('.si-doors button')).toHaveLength(3);
    await press(host.querySelectorAll<HTMLElement>('.si-doors button')[1]);
    expect(asked()).toBe('0');
  });
  it('skips the doors when the link said it', async () => { await open('signup', 'userType=Coordinator'); expect(asked()).toBe('0'); expect($('.st').dataset.kind).toBe('Coordinator'); });
  it('says what is missing beside the question, and stays there', async () => {
    await open('signup', 'userType=Client'); await send();
    expect(asked()).toBe('0'); expect($('#firstName-wrong').textContent).toBe(WORDS.en.need.first); expect($('#lastName-wrong').textContent).toBe(WORDS.en.need.last);
  });
  it('finds an email that has an account before asking for a password, and offers to log in with it', async () => {
    m.checkEmail.mockResolvedValue({ data: { action: 0, message: 'exists' } });
    await open('signup', 'userType=Client'); await type('#firstName', 'aline'); await type('#lastName', 'uwase'); await send();
    await type('#signupEmail', 'aline@example.com'); await press('#phoneNumber'); await send();
    expect(asked()).toBe('1'); expect($('#signupEmail-wrong').textContent).toBe(WORDS.en.taken);
    await press([...host.querySelectorAll('button')].find((b) => b.textContent === WORDS.en.takenGo)!);
    expect($<HTMLInputElement>('#loginEmail').value).toBe('aline@example.com');
  });
  it('sends everything once at the end, puts the name on the strip, and goes to the code', async () => {
    await open('signup', 'userType=Client'); await type('#firstName', 'aline'); await type('#lastName', 'uwase'); await send();
    expect($('.ob b').textContent).toBe('Aline Uwase'); expect(m.signup).not.toHaveBeenCalled();
    await type('#signupEmail', 'aline@example.com'); await press('#phoneNumber'); await send(); expect(asked()).toBe('2');
    await type('#signupPassword', 'short'); expect($<HTMLButtonElement>('button[type=submit]').disabled).toBe(true);
    await type('#signupPassword', 'Sunny*Lens2026'); await send();
    expect(m.signup).toHaveBeenCalledTimes(1); expect(m.signup.mock.calls[0][0]).toMatchObject({ firstName: 'aline', email: 'aline@example.com', phone: '250788123456', customerType: 'Client' });
    expect(m.push.mock.calls[0][0]).toContain('/user/auth/verify-otp');
  });
  it('goes back to the question the server refuses', async () => {
    m.signup.mockResolvedValue({ success: false, error: 'This email cannot be used.' });
    await open('signup', 'userType=Client'); await type('#firstName', 'a'); await type('#lastName', 'b'); await send(); await type('#signupEmail', 'a@example.com'); await press('#phoneNumber'); await send(); await type('#signupPassword', 'Sunny*Lens2026'); await send();
    expect(asked()).toBe('1'); expect($('#signupEmail-wrong').textContent).toBe('This email cannot be used.');
  });
});

describe('logging in', () => {
  const enter = async () => { await type('#loginEmail', 'a@example.com'); await type('#loginPassword', 'x'); await send(); };
  it('lets a viewer in and takes them to the events, where they used to be refused', async () => {
    m.login.mockResolvedValue({ success: true, data: { token: 't', customerId: 'c', customerType: 'Viewer', firstName: 'Jean' } });
    await open('login'); await enter();
    expect(m.enter).toHaveBeenCalled(); expect(m.push).toHaveBeenCalledWith('/user/events'); expect(host.querySelector('#asked')).toBeNull();
  });
  it('asks a client where to go', async () => { m.login.mockResolvedValue({ success: true, data: { token: 't', customerId: 'c', customerType: 'Client', firstName: 'Aline' } }); await open('login'); await enter(); expect(host.querySelector('#asked')).not.toBeNull(); });
  it('never lets a locked account in', async () => { m.login.mockResolvedValue({ success: true, data: { token: 't', accountLocked: true } }); await open('login'); await enter(); expect(m.enter).not.toHaveBeenCalled(); expect($('.si-bad')).not.toBeNull(); });
});

describe('words and small rules', () => {
  const shape = (o: unknown): unknown => (typeof o === 'function' ? 'f' : Array.isArray(o) ? o.map(shape) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, shape(v)])) : 's');
  it('says everything in three languages, without long dashes', () => { for (const l of ['fr', 'es']) expect(shape(WORDS[l])).toEqual(shape(WORDS.en)); expect(JSON.stringify(WORDS)).not.toMatch(/[–—]/); });
  it('knows where letters arrive', () => { expect(mailboxOf('a@gmail.com')?.name).toBe('Gmail'); expect(mailboxOf('a@hotmail.fr')?.name).toBe('Outlook'); expect(mailboxOf('a@studio.rw')).toBeNull(); });
  it('gives each account its own thing', () => { expect(['Client', 'User', 'Event-coordinator', 'Coordinator', 'Photographer', 'Viewer', ''].map(kindOf)).toEqual(['Client', 'Client', 'Coordinator', 'Coordinator', 'Photographer', 'Viewer', 'face']); });
  it('asks of a new password what the server asks', () => { expect(goodPassword('Sunny*Lens26')).toBe(true); expect(goodPassword('sunnylens26')).toBe(false); expect(goodPassword('S*1a')).toBe(false); });
});
