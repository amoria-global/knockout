import type { Metadata } from "next";
import ExploreClient from "./ExploreClient";
import { BACKEND_BASE, feedUrl, type ExploreItem, type Facets } from "./exploreApi";

export const metadata: Metadata = {
  title: "Buy Event Photos and Video Clips from Rwanda",
  alternates: { canonical: "/explore" },
  description: "Photos and short video clips for sale by photographers in Rwanda. Preview the collection, pay by Mobile Money or card, and get the original in your inbox.",
  openGraph: {
    title: "Buy Event Photos and Video Clips from Rwanda | Amoria Connekyt",
    description: "Photos and short video clips for sale by photographers in Rwanda.",
    type: "website",
  },
};

/** The first page of the feed and the filter counts are fetched on the server, so the first photos are in the HTML and start loading at once. */
async function firstPage(): Promise<{ items: ExploreItem[]; nextCursor: string | null } | null> {
  try {
    const res = await fetch(feedUrl({ currency: "USD", sort: "newest", size: 24 }), { next: { revalidate: 30 } });
    const body = await res.json();
    if (!res.ok || body?.action !== 1) return null;
    return { items: body.data.items, nextCursor: body.data.nextCursor ?? null };
  } catch { return null; }
}
async function firstFacets(): Promise<Facets | null> {
  try {
    const res = await fetch(`${BACKEND_BASE}/api/public/explore/facets?currency=USD`, { next: { revalidate: 30 } });
    const body = await res.json();
    return res.ok && body?.action === 1 ? (body.data as Facets) : null;
  } catch { return null; }
}

export default async function Page() {
  const [initial, facets] = await Promise.all([firstPage(), firstFacets()]);
  return <ExploreClient initial={initial} initialFacets={facets} />;
}
