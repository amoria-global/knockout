import { describe, expect, it } from 'vitest';
import type { ErrorEvent } from '@sentry/nextjs';
import { scrubSdkEvent } from './sdkFilter';

/** What the Sentry SDK is allowed to send: nothing nobody can act on, nothing personal, fatal only for a crashed page. */
const event = (over: Partial<ErrorEvent> = {}, message = 'boom', filename = 'https://connekyt.com/_next/static/chunks/app.js'): ErrorEvent =>
  ({
    type: undefined,
    exception: { values: [{ type: 'Error', value: message, stacktrace: { frames: [{ filename }] } }] },
    level: 'error',
    ...over,
  }) as ErrorEvent;

describe('scrubSdkEvent: noise', () => {
  it.each([
    ['an in-app browser script', event({}, 'Error invoking postMessage: Java object is gone', 'iabjs://navigation_performance_logger_android')],
    ['a browser extension', event({}, 'x is not a function', 'chrome-extension://abcdef/content.js')],
    ['a cross-origin script error', event({}, 'Script error.', '')],
    ['a dropped connection', event({}, 'Failed to fetch', 'https://connekyt.com/_next/static/chunks/app.js')],
    ['a headless crawler runtime frame', event({}, "Cannot read properties of null (reading 'replace')", 'ext:core/01_core.js')],
    ['a DOM constructor a crawler lacks', event({}, 'NotSupportedError: This constructor is not implemented yet.', 'https://connekyt.com/_next/static/chunks/app.js')],
    ['the iOS Firefox reader missing', event({}, "Can't find variable: __firefox__", 'https://connekyt.com/user/browse-photos/x')],
    ['a script from an executors folder we do not serve', event({}, "Cannot read properties of undefined (reading 'M_ID')", 'app:///executors/200.js')],
    ['a killed timer', event({}, 'callback `timer callback` was terminated', 'https://connekyt.com/_next/static/chunks/app.js')],
    ['a missing manifest while a deploy swaps the build', event({}, 'Invariant: The client reference manifest for route "/user/auth/signup" does not exist. This is a bug in Next.js.', '/var/www/x.js')],
    ['a missing client module while a deploy swaps the build', event({}, 'Could not find the module "[project]/node_modules/next/x.js#IconMark" in the React Client Manifest.', '/var/www/x.js')],
  ])('drops %s', (_n, e) => {
    expect(scrubSdkEvent(e)).toBeNull();
  });

  it('keeps an executors-named file when our own bundle is in the stack', () => {
    const e = event({}, 'boom', 'https://connekyt.com/_next/static/chunks/app.js');
    e.exception!.values![0].stacktrace!.frames!.unshift({ filename: 'app:///executors/200.js' });
    expect(scrubSdkEvent(e)).not.toBeNull();
  });

  it('keeps a real error from our bundle', () => {
    expect(scrubSdkEvent(event({}, "Cannot read properties of undefined (reading 'id')"))).not.toBeNull();
  });
});

describe('scrubSdkEvent: scanner probes', () => {
  const probe = (over: Partial<ErrorEvent> = {}) =>
    event({ request: { method: 'POST', url: 'https://connekyt.com/' }, contexts: { nextjs: { route_type: 'action' } }, ...over }, 'useLanguage must be used within LanguageProvider');

  it('drops a Server Action POST to a page that fails to render', () => {
    expect(scrubSdkEvent(probe())).toBeNull();
  });

  it('keeps the same error on an ordinary page request, which would be a real bug', () => {
    expect(scrubSdkEvent(probe({ request: { method: 'GET', url: 'https://connekyt.com/' } }))).not.toBeNull();
    expect(scrubSdkEvent(probe({ contexts: { nextjs: { route_type: 'render' } } }))).not.toBeNull();
  });

  it('keeps any other error from a Server Action', () => {
    expect(scrubSdkEvent(event({ request: { method: 'POST', url: 'https://connekyt.com/' }, contexts: { nextjs: { route_type: 'action' } } }, 'db is down'))).not.toBeNull();
  });
});

describe('scrubSdkEvent: bots posting to a path that does not exist', () => {
  const invariant = 'Invariant: Expected RSC response, got text/plain. This is a bug in Next.js.';
  const post = (over: Partial<ErrorEvent> = {}) =>
    event({ request: { method: 'POST', url: 'https://connekyt.com/api' }, contexts: { nextjs: { router_path: '/_not-found/page' } }, ...over }, invariant);

  it('drops the invariant a POST to the not-found page trips', () => {
    expect(scrubSdkEvent(post())).toBeNull();
  });

  it('keeps it anywhere else, or for a GET, or any other error on the not-found page', () => {
    expect(scrubSdkEvent(post({ contexts: { nextjs: { router_path: '/events/page' } } }))).not.toBeNull();
    expect(scrubSdkEvent(post({ request: { method: 'GET', url: 'https://connekyt.com/api' } }))).not.toBeNull();
    expect(scrubSdkEvent(event({ request: { method: 'POST', url: 'https://connekyt.com/api' }, contexts: { nextjs: { router_path: '/_not-found/page' } } }, 'db is down'))).not.toBeNull();
  });
});

describe('scrubSdkEvent: a page animation the browser left out', () => {
  const skipped = (type: string, value: string) => event({ exception: { values: [{ type, value }] } } as Partial<ErrorEvent>);

  it('drops it', () => {
    expect(scrubSdkEvent(skipped('AbortError', 'Skipping view transition because skipTransition() was called.'))).toBeNull();
  });

  it('keeps every other AbortError, and any other error that names a transition', () => {
    expect(scrubSdkEvent(skipped('AbortError', 'The payment request was stopped'))).not.toBeNull();
    expect(scrubSdkEvent(skipped('TypeError', 'view transition is not a function'))).not.toBeNull();
  });
});

describe('scrubSdkEvent: personal data', () => {
  it('removes the user, cookies, headers and the URL query, and scrubs emails and phone numbers in messages', () => {
    const e = scrubSdkEvent(
      event(
        {
          user: { ip_address: '197.0.0.1', email: 'jo@mail.com' },
          request: { url: 'https://connekyt.com/pay?email=jo@mail.com#x', method: 'GET', headers: { cookie: 'a=b' }, cookies: { a: 'b' } },
          message: 'failed for jo@mail.com on +250 788 123 456',
          breadcrumbs: [{ timestamp: 1, category: 'ui.click', level: 'info', message: 'clicked jo@mail.com', data: { to: '/pay?email=jo@mail.com' } }],
        },
        'bad value for jo@mail.com',
      ),
    )!;
    const text = JSON.stringify(e);
    expect(e.user).toBeUndefined();
    expect(e.request).toEqual({ url: 'https://connekyt.com/pay', method: 'GET' });
    expect(text).not.toContain('jo@mail.com');
    expect(text).not.toContain('788 123 456');
    expect(e.breadcrumbs).toEqual([{ timestamp: 1, category: 'ui.click', level: 'info', type: undefined }]);
  });
});

describe('scrubSdkEvent: severity', () => {
  it('turns an ordinary fatal into error', () => {
    expect(scrubSdkEvent(event({ level: 'fatal' }))!.level).toBe('error');
  });

  it('keeps fatal for a crashed page', () => {
    expect(scrubSdkEvent(event({ level: 'fatal', tags: { kind: 'page.crash' } }))!.level).toBe('fatal');
  });
});

describe('scrubSdkEvent: a damaged copy of the Google sign-in script', () => {
  const broken = (type: string, files: string[]) =>
    ({ exception: { values: [{ type, value: 'Invalid Unicode escape sequence', stacktrace: { frames: files.map((filename) => ({ filename })) } }] } }) as never;

  it('is dropped: the file did not parse in one browser, and none of our code is in the trace (CONNEKYT-LANDING-T)', () => {
    expect(scrubSdkEvent(broken('SyntaxError', ['app:///gsi/client']))).toBeNull();
    expect(scrubSdkEvent(broken('SyntaxError', ['https://accounts.google.com/gsi/client']))).toBeNull();
  });

  it('keeps any other failure of that script, and a syntax error in our own files', () => {
    expect(scrubSdkEvent(broken('TypeError', ['app:///gsi/client']))).not.toBeNull();
    expect(scrubSdkEvent(broken('SyntaxError', ['app:///gsi/client', 'app:///_next/static/chunks/a.js']))).not.toBeNull();
    expect(scrubSdkEvent(broken('SyntaxError', []))).not.toBeNull();
  });
});
