import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// jsdom refuses to load scripts, so the script tags the hook adds are recorded instead of attached.
let added: HTMLScriptElement[] = [];
const scripts = () => added;

describe('Google sign-in loads only where a screen uses it', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_GOOGLE_CLIENT_ID', 'test-client.apps.googleusercontent.com');
    document.body.innerHTML = '';
    added = [];
    vi.spyOn(document.body, 'appendChild').mockImplementation(((n: Node) => { if (n instanceof HTMLScriptElement && n.src.includes('accounts.google.com')) added.push(n); return n; }) as typeof document.body.appendChild);
    delete (window as unknown as { google?: unknown }).google;
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  it('adds no script to a page that never mounts a sign-in screen', async () => {
    await import('./useGoogleLogin');
    expect(scripts()).toHaveLength(0);
  });

  it('adds the script once for several screens, and starts the sign-in after it has loaded', async () => {
    const { useGoogleLogin } = await import('./useGoogleLogin');
    const requestAccessToken = vi.fn();
    const initTokenClient = vi.fn(() => ({ requestAccessToken, requestCode: vi.fn() }));
    let go: (() => void) | undefined;
    const onSuccess = vi.fn();
    function A() { go = useGoogleLogin({ onSuccess }) as () => void; return null; }
    function B() { useGoogleLogin({ onSuccess }); return null; }

    const host = document.createElement('div');
    document.documentElement.appendChild(host);
    const root = createRoot(host);
    await act(async () => { root.render(<><A /><B /></>); });

    expect(scripts()).toHaveLength(1);
    expect(scripts()[0].src).toContain('accounts.google.com/gsi/client');
    // before the script has loaded a click does nothing and does not throw
    expect(() => go?.()).not.toThrow();
    expect(requestAccessToken).not.toHaveBeenCalled();

    (window as unknown as { google: unknown }).google = { accounts: { oauth2: { initTokenClient } } };
    await act(async () => { scripts()[0].onload?.(new Event('load')); });
    expect(initTokenClient).toHaveBeenCalled();
    const cfg = (initTokenClient.mock.calls[0] as unknown as [{ client_id: string; scope: string; callback: (r: unknown) => void }])[0];
    expect(cfg.client_id).toBe('test-client.apps.googleusercontent.com');
    expect(cfg.scope).toBe('openid profile email ');

    act(() => go?.());
    expect(requestAccessToken).toHaveBeenCalledTimes(1);
    cfg.callback({ access_token: 'x' });
    expect(onSuccess).toHaveBeenCalledWith({ access_token: 'x' });
    await act(async () => { root.unmount(); });
  });
});
