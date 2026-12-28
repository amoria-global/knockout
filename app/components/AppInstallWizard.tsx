'use client';

import dynamic from 'next/dynamic';
import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { detectMobilePlatform, type MobilePlatform } from '@/lib/qr/eventQr';
import {
  DISMISS_KEY,
  PENDING_INSTALL_KEY,
  SESSION_DISMISS_KEY,
  appDeepLinkFor,
  destinationFor,
  dismissUntil,
  isPendingInstall,
  isQrVisit,
  shouldShowWizard,
  storeUrlFor,
} from '@/lib/appInstall/appInstall';
import { getAppTarget, subscribeAppTarget } from '@/lib/appInstall/target';
import { saveDeferredLink } from '@/lib/appInstall/deferredLink';

/**
 * The "get the app" wizard. A phone that opens a shared link or a scanned QR code is offered the Connekyt app first,
 * with the web as the alternative:
 *   welcome   what the app adds, one tap to the store, "I already have it", "continue on the web"
 *   checking  looking for the app on this phone
 *   missing   the app did not open: the store button again
 *   returned  the visitor came back after opening the store: "Open in the app"
 * A web page cannot tell whether an app is installed, so "I already have it" fires the app link and watches whether
 * the page was handed over (hidden or blurred) within a moment. Desktop browsers, installed web apps and the pages
 * outside the share routes never see it (see lib/appInstall/appInstall.ts). What it looks like is in InstallSheet.tsx.
 */

const PROBE_MS = 1600;
/** Only a phone that is shown the window fetches it. */
const InstallSheet = dynamic(() => import('./InstallSheet'), { ssr: false });

type Phase = 'closed' | 'welcome' | 'checking' | 'missing' | 'returned';

function readNumber(storage: Storage | null, key: string): number | null {
  try {
    const v = Number(storage?.getItem(key));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

function safeSet(storage: Storage | null, key: string, value: string): void {
  try { storage?.setItem(key, value); } catch { /* private mode: the wizard just asks again */ }
}

function safeRemove(storage: Storage | null, key: string): void {
  try { storage?.removeItem(key); } catch { /* ignore */ }
}

export default function AppInstallWizard(): React.JSX.Element | null {
  const pathname = usePathname() || '/';
  const search = useSearchParams();
  const target = useSyncExternalStore(subscribeAppTarget, getAppTarget, () => null);
  const [platform, setPlatform] = useState<MobilePlatform>(null);
  const [phase, setPhase] = useState<Phase>('closed');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fromQr = isQrVisit(search);
  const searchKey = search.toString();

  // Decide whether to open, once the platform and the page are known.
  useEffect(() => {
    const p = detectMobilePlatform();
    setPlatform(p);
    const now = Date.now();
    const standalone = typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
    const local = typeof window !== 'undefined' ? window.localStorage : null;
    const session = typeof window !== 'undefined' ? window.sessionStorage : null;
    const show = shouldShowWizard({
      platform: p,
      pathname,
      search: new URLSearchParams(searchKey),
      now,
      dismissedUntil: readNumber(local, DISMISS_KEY),
      dismissedThisSession: !!session?.getItem(SESSION_DISMISS_KEY),
      standalone: !!standalone,
    });
    if (!show) { setPhase('closed'); return; }
    setPhase(isPendingInstall(readNumber(local, PENDING_INSTALL_KEY), now) ? 'returned' : 'welcome');
  }, [pathname, searchKey]);

  const clearTimer = useCallback(() => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
  }, []);
  useEffect(() => clearTimer, [clearTimer]);

  const continueOnWeb = useCallback(() => {
    clearTimer();
    if (fromQr) safeSet(window.sessionStorage, SESSION_DISMISS_KEY, '1');
    else safeSet(window.localStorage, DISMISS_KEY, String(dismissUntil(Date.now())));
    setPhase('closed');
  }, [clearTimer, fromQr]);

  // Going to the store: remember where the visitor was headed (the installed app reads it back and carries them there
  // after sign-up) and that they went, so coming back offers "Open in the app" instead of the pitch again.
  const goToStore = useCallback(async (e?: React.SyntheticEvent) => {
    e?.preventDefault();
    if (!platform) return;
    safeSet(window.localStorage, PENDING_INSTALL_KEY, String(Date.now()));
    const code = await saveDeferredLink(destinationFor(pathname, new URLSearchParams(searchKey), target), platform);
    window.location.href = storeUrlFor(platform, fromQr, code);
  }, [platform, pathname, searchKey, target, fromQr]);

  const openApp = useCallback(() => {
    setPhase('checking');
    let handedOver = false;
    const mark = () => { handedOver = true; };
    const onVisibility = () => { if (document.visibilityState === 'hidden') handedOver = true; };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', mark);
    window.addEventListener('blur', mark);
    clearTimer();
    timerRef.current = setTimeout(() => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', mark);
      window.removeEventListener('blur', mark);
      if (handedOver) {
        safeRemove(window.localStorage, PENDING_INSTALL_KEY);
        setPhase('closed');
      } else {
        setPhase('missing');
      }
    }, PROBE_MS);
    window.location.href = appDeepLinkFor(pathname, new URLSearchParams(searchKey), target);
  }, [clearTimer, pathname, searchKey, target]);

  if (phase === 'closed' || !platform) return null;
  return (
    <InstallSheet
      phase={phase} platform={platform} pathname={pathname} fromQr={fromQr} store={storeUrlFor(platform, fromQr)}
      onStore={goToStore} onOpenApp={openApp} onWeb={continueOnWeb}
    />
  );
}
