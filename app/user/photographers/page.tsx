import PhotographersPage from '../../pages/photographer/photographers';
import { fetchFirstPhotographers, staticPageMetadata } from "@/lib/seo/seo";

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
  return <PhotographersPage initial={initial} />;
}
