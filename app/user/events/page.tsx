import { preload } from 'react-dom';
import Events from '../../pages/events/events';
import { staticPageMetadata } from "@/lib/seo/seo";

export const metadata = staticPageMetadata({
  title: "Events",
  description: "Discover upcoming and recent events, reserve your spot or watch live on Amoria Connekyt.",
  path: "/user/events",
});

export default function Page() {
  // The hero picture is the first thing people see here: ask for it before the scripts have run.
  preload('/opt/events-hero.webp', { as: 'image', fetchPriority: 'high' });
  return <Events />;
}
