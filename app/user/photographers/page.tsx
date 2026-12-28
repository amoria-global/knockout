import { fetchDirectoryFacts, fetchFirstPhotographers, fetchSitemapFeed, staticPageMetadata } from '@/lib/seo/seo';
import { slugsFor } from '@/lib/seo/publicOnly';
import Directory from './Directory';
import { everybody, lineUp } from './roster';

export const metadata = staticPageMetadata({
  title: 'Book Event Photographers and Videographers in Rwanda',
  description: 'Meet photographers and videographers in Kigali and across Rwanda for weddings, portraits, fashion and business. See their work, check your date and book online.',
  path: '/user/photographers',
});

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Photographers({ searchParams }: Props) {
  const { category } = await searchParams;
  // The first results come with the page, so nobody (and no search engine) waits for a second request to see a photographer.
  const [initial, facts, all] = await Promise.all([fetchFirstPhotographers(typeof category === 'string' ? category : undefined), fetchDirectoryFacts(), everybody()]);
  // Straight to each profile's own address, without the detour through ?id=.
  const slugs = all.length || initial ? await slugsFor([...new Set([...all, ...(initial?.content ?? [])].map((c) => c.id))], fetchSitemapFeed) : {};
  return <Directory initial={initial} facts={facts} people={lineUp(all, Math.floor(Date.now() / 86_400_000))} slugs={slugs} />;
}
