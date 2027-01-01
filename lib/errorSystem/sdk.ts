/**
 * The Sentry SDK, fetched after the page has settled instead of before it could answer a touch. Nothing is missed meanwhile: errors are
 * caught from the first moment, kept, and handed over with their stacks when it arrives. An error also makes it come at once.
 */
export type Sdk = typeof import('./sdkParts');
type Setup = (sdk: Sdk) => void;

let sdk: Sdk | null = null;
let setup: Setup | null = null;
let coming: Promise<Sdk> | null = null;
let failed = false;
const onFail: (() => void)[] = [];

export const sdkNow = (): Sdk | null => sdk;
/** True when the SDK is running or on its way. */
export const sdkExpected = (): boolean => !failed && (sdk !== null || setup !== null);
/** Called if it never arrives, so that the plain sender can take over. */
export function whenSdkFails(run: () => void): void { if (failed) run(); else onFail.push(run); }

export function loadSdk(get: () => Promise<Sdk> = () => import('./sdkParts')): Promise<Sdk> {
  return (coming ??= get().then((s) => { setup?.(s); sdk = s; return s; }, (e) => { failed = true; onFail.splice(0).forEach((f) => f()); throw e; }));
}

/**
 * A script that does not parse throws an error without a stack: only the event says which file it was. It is written into the stack here,
 * or nobody could tell a damaged copy of Google's script from one of ours (Sentry CONNEKYT-LANDING-T).
 */
function named(e: ErrorEvent): unknown {
  const x: unknown = e.error;
  if (x instanceof SyntaxError && e.filename && !/\n\s+at |@/.test(x.stack ?? '')) x.stack = `${x.name}: ${x.message}\n    at ${e.filename}:${e.lineno || 1}:${e.colno || 1}`;
  return x;
}

/** Starts catching at once and fetches the SDK when the browser has nothing better to do. */
export function startSdk(init: Setup, get?: () => Promise<Sdk>): void {
  if (setup || typeof window === 'undefined') return;
  setup = init;
  const early: unknown[] = [];
  const bring = () => {
    loadSdk(get).then((s) => { stop(); early.splice(0).forEach((e) => s.captureException(e)); }).catch(stop);
  };
  const keep = (e: unknown) => { if (early.length < 10) early.push(e); bring(); };
  const error = (e: ErrorEvent) => { if (e.error) keep(named(e)); };
  const rejection = (e: PromiseRejectionEvent) => keep(e.reason);
  const stop = () => { window.removeEventListener('error', error); window.removeEventListener('unhandledrejection', rejection); };
  window.addEventListener('error', error);
  window.addEventListener('unhandledrejection', rejection);
  const rest = () => window.setTimeout(() => ('requestIdleCallback' in window ? window.requestIdleCallback(bring, { timeout: 4000 }) : bring()), 3500);
  if (document.readyState === 'complete') rest(); else window.addEventListener('load', rest, { once: true });
}
