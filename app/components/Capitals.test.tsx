import React, { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import Capitals from './Capitals';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement, root: Root;
const kept: Record<string, string> = {};
function Field({ id, ...p }: { id: string } & React.InputHTMLAttributes<HTMLInputElement>) { const [v, set] = useState(''); kept[id] = v; return <input id={id} type="text" {...p} value={v} onChange={(e) => set(e.target.value)} />; }
const type = async (id: string, v: string) => act(async () => { const el = document.getElementById(id) as HTMLInputElement; el.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); });

beforeEach(async () => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); await act(async () => root.render(<><Capitals /><Field id="a" autoComplete="given-name" /><Field id="b" placeholder="Your full name" /><Field id="loginEmail" inputMode="email" autoComplete="username" /><Field id="onb-instagram" autoCapitalize="none" /><Field id="accessCode" placeholder="Code or name of the album" /><Field id="t" data-cap="sentence" /></>)); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

it('writes names with capitals, and the page keeps them that way', async () => {
  await type('a', 'ishimwe'); await type('b', 'ishimwe eric'); await type('t', 'wedding of aline');
  expect(kept).toMatchObject({ a: 'Ishimwe', b: 'Ishimwe Eric', t: 'Wedding of aline' });
});
it('never touches emails, handles or codes', async () => {
  await type('loginEmail', 'ishimwe@mail.com'); await type('onb-instagram', 'kigali'); await type('accessCode', 'abc');
  expect(kept).toMatchObject({ loginEmail: 'ishimwe@mail.com', 'onb-instagram': 'kigali', accessCode: 'abc' });
});
