import type { Metadata } from 'next';
import type { Other } from '@/lib/i18n/paths';
import { fetchLandingData } from '../landing/data';
import Landing from '../landing/Landing';
import { homeMetadata } from '../landing/meta';

export const revalidate = 600;
type Params = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  return homeMetadata((await params).lang as Other);
}
export default async function Page() {
  return <Landing data={await fetchLandingData()} />;
}
