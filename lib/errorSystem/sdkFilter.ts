import type { ErrorEvent } from '@sentry/nextjs';
import { scrubString } from './report';
import { isNoise } from './sentrySink';

/**
 * The Sentry SDK's last stop before an event leaves: drops what nobody can act on, strips anything personal, and keeps
 * `fatal` for a crashed page. It applies the same rules as the plain sender in `sentrySink.ts`, so an event looks the
 * same whichever path carried it.
 *
 * - Noise: a script injected by an in-app browser or extension, a stackless "Script error.", a bare network drop
 *   (`isNoise`). Judged on what the event says, never on who sent it.
 * - Scanner probes: a POST of a Server Action payload to a page, which fails while rendering because there is no action
 *   behind it. This site has no Server Actions, so the request is never ours (`isServerActionProbe`).
 * - Personal data: the user block, cookies, request headers, the query string of the page URL and anything that looks
 *   like an email, phone number or token inside a message or an exception value (`scrubString`).
 * - Severity: only `tags.kind === 'page.crash'` stays `fatal`; any other fatal from the SDK (an uncaught error on a page
 *   that keeps running) becomes `error`.
 */
export function scrubSdkEvent<T extends ErrorEvent>(event: T): T | null {
  const values = event.exception?.values ?? [];
  const first = values[0];
  const message = typeof first?.value === 'string' ? first.value : typeof event.message === 'string' ? event.message : '';
  const stack = (first?.stacktrace?.frames ?? []).map((f) => f.filename ?? f.abs_path ?? '').join('\n');
  if (isNoise({ kind: 'crash', where: 'window.error', detail: { message, stack } })) return null;
  if (isServerActionProbe(event, message)) return null;
  if (isBotPostOnNotFound(event, message)) return null;
  if (isDamagedGoogleScript(event)) return null;
  if (isSkippedTransition(event)) return null;

  event.user = undefined;
  if (event.request) {
    const url = typeof event.request.url === 'string' ? event.request.url.split(/[?#]/, 1)[0] : undefined;
    event.request = { ...(url ? { url } : {}), ...(event.request.method ? { method: event.request.method } : {}) };
  }
  if (typeof event.message === 'string') event.message = scrubString(event.message);
  for (const v of values) {
    if (typeof v.value === 'string') v.value = scrubString(v.value);
  }
  // Breadcrumbs carry URLs, click targets and console text. Keep the category and level, drop the content.
  if (event.breadcrumbs) {
    event.breadcrumbs = event.breadcrumbs.map((b) => ({ timestamp: b.timestamp, category: b.category, level: b.level, type: b.type }));
  }
  if (event.level === 'fatal' && event.tags?.kind !== 'page.crash') event.level = 'error';
  return event;
}

/**
 * A scanner POSTing a Server Action payload at a page. Next reports the render failure as a server error with
 * `route_type: 'action'`; no real visitor can produce it because nothing here submits a Server Action. Narrow on purpose:
 * only a POST that Next itself labels an action, and only the provider error such a bare render throws.
 */
function isServerActionProbe(event: ErrorEvent, message: string): boolean {
  const nextjs = (event.contexts as Record<string, { route_type?: unknown } | undefined> | undefined)?.nextjs;
  return (
    event.request?.method === 'POST' &&
    nextjs?.route_type === 'action' &&
    /must be used within (a )?[A-Za-z]*Provider/.test(message)
  );
}

/**
 * A bot POSTing to a path that does not exist (here `/api?_cb=...`). Next renders its not-found page for the POST and
 * trips its own invariant, "Expected RSC response, got text/plain" (Sentry CONNEKYT-LANDING-K, three events in two seconds,
 * never again). No visitor POSTs to the not-found page. Narrow on purpose: a POST, rendered as the not-found page, with
 * exactly that invariant.
 */
function isBotPostOnNotFound(event: ErrorEvent, message: string): boolean {
  const nextjs = (event.contexts as Record<string, { router_path?: unknown } | undefined> | undefined)?.nextjs;
  return (
    event.request?.method === 'POST' &&
    nextjs?.router_path === '/_not-found/page' &&
    /Expected RSC response, got text\/plain/.test(message)
  );
}

/**
 * Google's sign-in script did not parse, because one browser received a damaged copy (Sentry CONNEKYT-LANDING-T, one event).
 * Nothing here can repair that file. Narrow on purpose: only a SyntaxError, and only when every frame is that script, so a
 * real failure of Google sign-in is still reported.
 */
function isDamagedGoogleScript(event: ErrorEvent): boolean {
  const first = event.exception?.values?.[0];
  const frames = first?.stacktrace?.frames ?? [];
  return first?.type === 'SyntaxError' && frames.length > 0 && frames.every((f) => /\/gsi\/client$/.test(f.filename ?? f.abs_path ?? ''));
}

/**
 * Safari left out the animation between two pages and says so as an unhandled error (Sentry CONNEKYT-LANDING-Y and -10).
 * The next page opens as always, only without the movement. Narrow on purpose: only an AbortError about a view transition.
 */
function isSkippedTransition(event: ErrorEvent): boolean {
  const first = event.exception?.values?.[0];
  return first?.type === 'AbortError' && /view transition/i.test(first.value ?? '');
}
