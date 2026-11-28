'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Google sign-in without a site-wide provider.
 *
 * The library's provider added Google's 100 KB sign-in script to every page, though only the sign-in and booking screens use it.
 * This hook has the same call shape as the library's useGoogleLogin (implicit or auth-code flow), but the script is
 * requested when a screen that uses it mounts, shared by all of them, and not at all on pages that never mount one. It loads
 * on mount, not on click, so the click that opens the Google window is still a direct user action (popup blockers).
 */

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';
const SRC = 'https://accounts.google.com/gsi/client';

let loading: Promise<boolean> | null = null;

/** Loads the script once for the whole page. Resolves true when window.google is there, false if it could not load. */
export function loadGoogleScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  const w = window as unknown as { google?: { accounts?: unknown } };
  if (w.google?.accounts) return Promise.resolve(true);
  if (loading) return loading;
  loading = new Promise<boolean>(resolve => {
    const tag = document.createElement('script');
    tag.src = SRC;
    tag.async = true;
    tag.defer = true;
    tag.onload = () => resolve(true);
    tag.onerror = () => { loading = null; tag.remove(); resolve(false); };
    document.body.appendChild(tag);
  });
  return loading;
}

type Client = { requestAccessToken: (o?: unknown) => void; requestCode: () => void };
/** What Google returns to the callback: an access token (implicit flow) or an authorization code (auth-code flow). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type GoogleResponse = { access_token: string; code: string; error?: string; [key: string]: any };
type Options = {
  flow?: 'implicit' | 'auth-code';
  scope?: string;
  overrideScope?: boolean;
  state?: string;
  onSuccess?: (response: GoogleResponse) => void;
  onError?: (response?: GoogleResponse) => void;
  onNonOAuthError?: (e: unknown) => void;
  [key: string]: unknown;
};

export function useGoogleLogin({ flow = 'implicit', scope = '', onSuccess, onError, onNonOAuthError, overrideScope, state, ...props }: Options) {
  const [ready, setReady] = useState(false);
  const clientRef = useRef<Client | undefined>(undefined);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  const onNonOAuthErrorRef = useRef(onNonOAuthError);
  useEffect(() => { onSuccessRef.current = onSuccess; onErrorRef.current = onError; onNonOAuthErrorRef.current = onNonOAuthError; });

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) { console.warn('Google sign-in is not configured. Set NEXT_PUBLIC_GOOGLE_CLIENT_ID.'); return; }
    let live = true;
    void loadGoogleScript().then(ok => { if (live && ok) setReady(true); });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const g = (window as unknown as { google?: { accounts?: { oauth2?: Record<string, (c: unknown) => Client> } } }).google;
    const make = g?.accounts?.oauth2?.[flow === 'implicit' ? 'initTokenClient' : 'initCodeClient'];
    if (!make) return;
    clientRef.current = make({
      client_id: GOOGLE_CLIENT_ID,
      scope: overrideScope ? scope : `openid profile email ${scope}`,
      callback: (response: { error?: unknown }) => {
        if (response.error) return onErrorRef.current?.(response as GoogleResponse);
        onSuccessRef.current?.(response as GoogleResponse);
      },
      error_callback: (e: unknown) => onNonOAuthErrorRef.current?.(e),
      state,
      ...props,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, flow, scope, state]);

  const implicit = useCallback((override?: unknown) => clientRef.current?.requestAccessToken(override), []);
  const code = useCallback(() => clientRef.current?.requestCode(), []);
  return flow === 'implicit' ? implicit : code;
}
