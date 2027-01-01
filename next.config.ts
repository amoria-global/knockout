import type { NextConfig } from "next";
import createNextIntlPlugin from 'next-intl/plugin';
import { withSentryConfig } from '@sentry/nextjs/config';
import { execSync } from 'node:child_process';

const withNextIntl = createNextIntlPlugin('./i18n.ts');

// The release Sentry files every error under: the commit being built, read from git, so no variable has to be set by
// hand. The server unpacks each release into a folder without git, named <time>-<commit>, so there the folder says it.
function gitSha(): string | undefined {
  try {
    return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || undefined;
  } catch {
    return /[\\/]\d{14}-([0-9a-f]{7,40})$/.exec(process.cwd())?.[1];
  }
}
const release = process.env.SENTRY_RELEASE || gitSha();

// Security headers applied to every response.
// CSP is kept relatively permissive while we roll it out - tighten after 1 week of
// CSP-report logs show what's actually being loaded.
const REPORT_TO = 'https://backend.connekyt.com/api/remote/public/csp-report';

const SECURITY_HEADERS = [
  {
    // What we want to enforce next, only reported for now: no code built from text (eval), and no handlers written inside HTML
    // attributes, which is how injected markup usually runs. Read the reports for two weeks, then move these into the policy below.
    key: 'Content-Security-Policy-Report-Only',
    value: [
      "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://accounts.google.com https://www.google.com https://www.gstatic.com https://apis.google.com https://appleid.cdn-apple.com",
      "script-src-attr 'none'",
      `report-uri ${REPORT_TO}`,
    ].join('; '),
  },
  { key: 'Strict-Transport-Security', value: 'max-age=15552000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    // fullscreen=(self) is the browser default for top-level docs but
    // listing it explicitly guards against reverse-proxy / iframe
    // contexts silently revoking it, which would make the live-stream
    // player's Fullscreen button a no-op on tap.
    value: 'camera=(self), microphone=(self), geolocation=(self), fullscreen=(self), interest-cohort=()',
  },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      // appleid.cdn-apple.com - Apple's Sign in with Apple JS SDK, loaded on demand by
      //                         lib/auth/apple-js.ts when an Apple button is clicked.
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://accounts.google.com https://www.google.com https://www.gstatic.com https://apis.google.com https://appleid.cdn-apple.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      // Third-party image hosts the landing components already load:
      //   flagcdn        - language/country flag thumbnails in navbar + login
      //   unsplash       - event-photo placeholders (events listing, join-event/join-package)
      //   pinimg         - default photographer avatar placeholder
      //   svgrepo        - Google sign-in button icon
      //   gstatic        - Google sign-in button icon (Firebase UI variant)
      //   unpkg          - three-globe Earth texture images (HalfEarth component)
      //   googleusercontent - Google profile picture after OAuth login
      //   ui-avatars     - auto-generated participant avatar fallback in live-stream
      // *.r2.cloudflarestorage.com - media now lives in Cloudflare R2; the backend
      //                              302-redirects /uploads/** to a presigned R2 URL
      //                              when the file is not on local disk, so the
      //                              browser's final image request hits R2.
      "img-src 'self' data: blob: https://backend.connekyt.com https://*.r2.cloudflarestorage.com https://*.cloudflarestream.com https://lh3.googleusercontent.com https://flagcdn.com https://images.unsplash.com https://i.pinimg.com https://www.svgrepo.com https://www.gstatic.com https://unpkg.com https://ui-avatars.com https://*.basemaps.cartocdn.com https://basemaps.cartocdn.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      // cdn.jsdelivr.net          - world-atlas TopoJSON fetched by Rotating/HalfEarth globes
      // unpkg.com                 - three-globe texture URLs are also fetched via JS, not only rendered as <img>
      // www.googleapis.com        - /oauth2/v3/userinfo call in handleGoogleLoginSuccess /
      //                             handleGoogleSignupSuccess (auth/login.tsx) to resolve the
      //                             Google account's email + given/family name after GIS returns an
      //                             access token. Without this, Google sign-in fails with "Failed to fetch".
      // *.cloudflarestream.com    - WHEP HTTP SDP exchange in WHEPClient, used by
      //                             events/live-stream.tsx to play paid live streams.
      // appleid.apple.com / appleid.cdn-apple.com - Sign in with Apple popup flow.
      // blob: is the face program of the video studio, unpacked on the phone (app/studio/ai.ts).
      "connect-src 'self' blob: https://backend.connekyt.com https://dashboard.connekyt.com https://accounts.google.com https://www.googleapis.com wss://backend.connekyt.com https://cdn.jsdelivr.net https://unpkg.com https://*.cloudflarestream.com https://appleid.apple.com https://appleid.cdn-apple.com",
      "media-src 'self' blob: https://*.r2.cloudflarestorage.com https://*.cloudflarestream.com",
      // www.google.com - Google Maps embed iframe on the contact page.
      // appleid.apple.com - Sign in with Apple may host its sheet in a frame as well as a popup.
      "frame-src 'self' https://accounts.google.com https://customer-ngk2huwatflljurq.cloudflarestream.com https://*.cloudflarestream.com https://www.google.com https://appleid.apple.com",
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
      "upgrade-insecure-requests",
    ].join('; '),
  },
];

const nextConfig: NextConfig = {
  // Lets the plain error sender (lib/errorSystem/sentrySink.ts) tag its events with the same release as the SDK's.
  ...(release ? { env: { NEXT_PUBLIC_SENTRY_RELEASE: release } } : {}),
  turbopack: {
    root: __dirname,
  },
  // page-flip (used internally by react-pageflip) ships only a CJS build with no ESM
  // "module" field, which trips Turbopack's ESM resolver. Transpiling both packages
  // through SWC routes them through Next's bundler and resolves the module graph cleanly.
  transpilePackages: ['react-pageflip', 'page-flip'],
  images: {
    // On the server backend.connekyt.com is this same machine (/etc/hosts), and next/image refuses a local address, so every picture from
    // the backend answered 400 there and nowhere else. The hosts below are still the only ones it may ask.
    dangerouslyAllowLocalIP: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'backend.connekyt.com',
      },
      {
        // next/image follows the backend's /uploads/** 302 to a presigned R2
        // URL server-side and validates the final host - allow R2 or R2-served
        // photos fail optimization and render broken.
        protocol: 'https',
        hostname: '**.r2.cloudflarestorage.com',
      },
    ],
  },
  // "Browse Photos" became "Explore"; old links and bookmarks land on the new page.
  async redirects() {
    return [
      { source: "/user/browse-photos", destination: "/explore", permanent: false },
      // The Help link in every email sent before 2026-12-23.
      // One address for one page. A search engine saw the same page three times.
      { source: "/user/gallery", destination: "/user/hall-of-fame", permanent: true },
      { source: "/hall-of-fame", destination: "/user/hall-of-fame", permanent: true },
      // The referral policy is a section of the terms. Said here, the answer is a real redirect and not an empty page that moves on.
      { source: "/referral-program", destination: "/user/terms-of-service#referral-program", permanent: true },
      // Deleting an account is a section of the Privacy Policy. The app stores and older emails know this address, so it must always work.
      { source: "/user/delete-account", destination: "/user/privacy-policy#delete-account", permanent: false },
      { source: "/:lang(fr|es)/user/delete-account", destination: "/user/privacy-policy#delete-account", permanent: false },
      { source: "/user/photographer-guide", destination: "/user/guide", permanent: true },
      { source: "/:lang(fr|es)/user/photographer-guide", destination: "/:lang/user/guide", permanent: true },
      { source: "/help-center", destination: "/user/help-center", permanent: true },
      { source: "/user/browse-photos/recover", destination: "/explore?recover=1", permanent: false },
    ];
  },

  async headers() {
    return [
      {
        source: '/:path*',
        headers: SECURITY_HEADERS,
      },
      {
        // Pictures and clips made for the pages. Give a changed file a new name: browsers keep these for a month.
        source: '/:folder(opt|fonts|studio|guide)/:file*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }],
      },
      {
        // iOS reads this extensionless file as JSON for universal links; it must not be served as a download.
        source: '/.well-known/apple-app-site-association',
        headers: [{ key: 'Content-Type', value: 'application/json' }],
      },
    ];
  },
};

const configured = withNextIntl(nextConfig);

// Source maps are only produced when they can be uploaded and removed again. The Sentry plugin turns browser source
// maps on, and unless it deletes them after upload they would be served to every visitor, so without an auth token
// (local builds, CI) the plugin is not applied at all and no maps exist.
export default process.env.SENTRY_AUTH_TOKEN
  ? withSentryConfig(configured, {
      org: 'amoria-global-tech',
      project: 'connekyt-landing',
      sentryUrl: 'https://de.sentry.io/',
      authToken: process.env.SENTRY_AUTH_TOKEN,
      silent: true,
      telemetry: false,
      widenClientFileUpload: true,
      release: release ? { name: release } : undefined,
      sourcemaps: { deleteSourcemapsAfterUpload: true },
    })
  : configured;
