import { preload } from 'react-dom';
import Events from '../../pages/events/events';
import { fetchFirstEvents, staticPageMetadata } from "@/lib/seo/seo";

export const metadata = staticPageMetadata({
  title: "Events in Rwanda: Watch Live or Reserve a Spot",
  description: "Weddings, concerts, festivals and conferences on Connekyt. See what is live now, what is coming up and what just ended, then watch from any phone or TV.",
  path: "/user/events",
});

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ searchParams }: Props) {
  // The hero picture is the first thing people see here: ask for it before the scripts have run.
  preload('/opt/events-hero.webp', { as: 'image', fetchPriority: 'high' });
  const filtered = Object.values(await searchParams).some(Boolean);
  // A link that carries filters loads its own list in the browser, as before.
  return <Events initial={filtered ? null : await fetchFirstEvents()} />;
}
