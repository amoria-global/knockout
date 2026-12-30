import type { Metadata, Viewport } from 'next';
import ForApp from './ForApp';

/** The studio by itself, for the phone app: it opens this page inside its own window (docs/STUDIO.md). Nobody finds it by searching. */
export const metadata: Metadata = { title: 'Video wish', robots: { index: false, follow: false } };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, viewportFit: 'cover', themeColor: '#05070f' };
export default function Page() { return <ForApp />; }
