import type { Metadata } from 'next';
import Landing from '../landing/Landing';
import { fetchLandingData } from '../landing/data';
import PreviewLive from './PreviewLive';

// The new home page, for review only. Nothing links here and search engines are told to stay out. "/" is untouched until it is approved.
export const metadata: Metadata = {
  title: 'Landing preview',
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

export const revalidate = 600;

export default async function Page() {
  return <><Landing data={await fetchLandingData()} /><PreviewLive /></>;
}
