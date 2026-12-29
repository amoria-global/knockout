import { preload } from 'react-dom';
import List from '../../events/List';
import { fetchFirstEvents, staticPageMetadata } from "@/lib/seo/seo";

// What is live changes by the minute.
export const dynamic = 'force-dynamic';

export const metadata = staticPageMetadata({
  title: "Events in Rwanda: Watch Live or Reserve a Spot",
  description: "Weddings, concerts, festivals and conferences on Connekyt. See what is live now, what is coming up and what just ended, then watch from any phone or TV.",
  path: "/user/events",
});

export default async function Page() {
  // The people in front of the big screen are asked for before the scripts have run.
  preload('/events/crowd.webp', { as: 'image' });
  return <List initial={await fetchFirstEvents()} />;
}
