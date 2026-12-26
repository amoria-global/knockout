import PhotographersPage from '../../pages/photographer/photographers';
import { fetchFirstPhotographers, fetchSitemapFeed, staticPageMetadata } from "@/lib/seo/seo";
import { slugsFor } from "@/lib/seo/publicOnly";

export const metadata = staticPageMetadata({
  title: "Book Event Photographers and Videographers in Rwanda",
  description: "Compare verified photographers and videographers for weddings, concerts, birthdays and corporate events. See their work, prices, ratings and free dates, then book online.",
  path: "/user/photographers",
});

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Photographers({ searchParams }: Props) {
  const { category } = await searchParams;
  // The first results come with the page, so nobody (and no search engine) waits for a second request to see a photographer.
  const initial = await fetchFirstPhotographers(typeof category === 'string' ? category : undefined);
  // Straight to each profile's own address, without the detour through ?id=.
  const slugs = initial ? await slugsFor(initial.content.map((c) => c.id), fetchSitemapFeed) : {};
  return <PhotographersPage initial={initial} slugs={slugs} />;
}
