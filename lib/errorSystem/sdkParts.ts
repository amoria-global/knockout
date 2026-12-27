/** The three things we use of the Sentry SDK. Fetching the whole package at once would bring its replay, feedback and tracing along. */
export { captureException, init, withScope } from '@sentry/nextjs';
