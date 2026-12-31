import Capitals from './components/Capitals';
import { Suspense } from "react";
import { scriptJson } from "@/lib/seo/safeHtml";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import BackToTop from "./components/BackToTop";
import Going from "./components/Going";
import StyledJsxRegistry from "./providers/StyledJsxRegistry";
import { LanguageProvider } from "./providers/LanguageProvider";
import { AuthProvider } from "./providers/AuthProvider";
import { ToastProvider } from "@/lib/notifications/ToastProvider";
import { BannerNotification, OfflineBanner } from "./components/Toast";
import { ErrorBoundary } from "./components/ErrorBoundary";
import AppInstallWizard from "./components/AppInstallWizard";
import ErrorHost from "./components/errors/ErrorHost";
import { SITE_URL, SITE_NAME } from "@/lib/seo/seo";
import { DESCRIPTION, HEADLINE } from "@/lib/seo/facts";
import { SITE_JSONLD } from "@/lib/seo/siteGraph";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // Child pages set just their part (e.g. "Book - Legacy Studio") and this
  // template appends the brand → "Book - Legacy Studio | Connekyt".
  title: {
    default: `${SITE_NAME} | ${HEADLINE}`,
    template: `%s | ${SITE_NAME}`,
  },
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "Connekyt", "MediaTech marketplace", "event technology", "book photographers", "event photography",
    "sell moments", "live streaming", "digital memory book", "find my photos", "Amoria Global Tech",
  ],
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: `${SITE_NAME} | ${HEADLINE}`,
    description: DESCRIPTION,
    url: SITE_URL,
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} | ${HEADLINE}`,
    description: DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: "cover",
  themeColor: "#083A85",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* The page font comes from this site and is asked for first, so text does not change shape after it is drawn. The two script
            fonts (used on a few pages) load without blocking the first paint. */}
        <link rel="preload" href="/fonts/pragati-narrow-400.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="preload" href="/fonts/pragati-narrow-700.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Alex+Brush&family=Kaushan+Script&display=swap" media="print" data-xp-late="" />
        <script dangerouslySetInnerHTML={{ __html: "addEventListener('load',function(){document.querySelectorAll('link[data-xp-late]').forEach(function(l){l.media='all'})})" }} />
      </head>
      <body className="antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: scriptJson(SITE_JSONLD) }}
        />
        <StyledJsxRegistry>
        <LanguageProvider>
          <Capitals />
            <AuthProvider>
              <ToastProvider>
                <ErrorBoundary>
                  {children}
                  <Suspense fallback={null}>
                    <Going />
                  </Suspense>
                  <BackToTop />
                  <BannerNotification />
                  <OfflineBanner />
                  <Suspense fallback={null}>
                    <AppInstallWizard />
                  </Suspense>
                  {/* Toasts and decision dialogs raised by showError() from any page. */}
                  <ErrorHost />
                </ErrorBoundary>
              </ToastProvider>
            </AuthProvider>
        </LanguageProvider>
        </StyledJsxRegistry>
      </body>
    </html>
  );
}
