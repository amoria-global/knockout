import { startSdk } from './lib/errorSystem/sdk';
import { scrubSdkEvent } from './lib/errorSystem/sdkFilter';
import { quietPageTurns } from './lib/pageTurn';

quietPageTurns(window);

/**
 * Browser error reporting through the Sentry SDK, so uncaught errors carry real stack frames that the uploaded source
 * maps turn into file and line. Reports go to this site's own `/api/monitoring` (which forwards them to Sentry), so an ad
 * blocker that blocks sentry.io does not hide them. Nothing is sent unless a DSN is configured.
 *
 * The release is set by the build (the git commit), see next.config.ts. No tracing or replay, and the SDK sends no personal data by default.
 * The SDK itself is fetched after the page has settled; lib/errorSystem/sdk.ts keeps what goes wrong before that.
 * Handled failures that show a support code still go through `lib/errorSystem/sentrySink.ts`.
 */
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  startSdk((Sentry) => Sentry.init({
    dsn,
    release: process.env.NEXT_PUBLIC_SENTRY_RELEASE,
    tunnel: '/api/monitoring',
    environment: process.env.NODE_ENV === 'production' ? 'production' : 'development',
    tracesSampleRate: 0,
    beforeSend: scrubSdkEvent,
    initialScope: { tags: { app: 'landing', platform: 'web' } },
  }));
}
