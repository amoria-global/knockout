import { fetchDirectoryFacts, fetchFirstPhotographers, fetchSitemapFeed, staticPageMetadata } from '@/lib/seo/seo';
import { slugsFor } from '@/lib/seo/publicOnly';
import Directory from './Directory';
import { everybody, lineUp } from './roster';
import { inTurn } from './turn';

export const metadata = staticPageMetadata({
  title: 'Book Event Photographers and Videographers in Rwanda',
  description: 'Meet photographers and videographers in Kigali and across Rwanda for weddings, portraits, fashion and business. See their work, check your date and book online.',
  path: '/user/photographers',
});

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Photographers({ searchParams }: Props) {
  const { category } = await searchParams, day = Math.floor(Date.now() / 86_400_000);
  // Everybody comes with the page, so the first view is not a choice somebody made, and nobody waits for a second request.
  const [initial, facts, all] = await Promise.all([typeof category === 'string' ? fetchFirstPhotographers(category) : null, fetchDirectoryFacts(), everybody()]);
  // Straight to each profile's own address, without the detour through ?id=.
  const slugs = all.length || initial ? await slugsFor([...new Set([...all, ...(initial?.content ?? [])].map((c) => c.id))], fetchSitemapFeed) : {};
  return <Directory all={inTurn(all, day)} day={day} initial={initial} facts={facts} people={lineUp(all, day)} slugs={slugs} />;
}
