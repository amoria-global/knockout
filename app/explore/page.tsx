import type { Metadata } from "next";
import { preload } from "react-dom";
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
  // The hero picture is the largest paint on the page, so the browser is told about it before any script runs.
  const hero = initial?.items.find(i => i.previewUrl && i.mediaType === "PHOTO" && (i.aspectRatio || 1) >= 1.2) || initial?.items.find(i => i.previewUrl);
  if (hero?.previewUrl) {
    const s640 = hero.srcset?.["640"]; const s1600 = hero.srcset?.["1600"];
    preload(hero.previewUrl, {
      as: "image", fetchPriority: "high",
      ...(s640 && s1600 ? { imageSrcSet: `${s640} 640w, ${s1600} 1600w`, imageSizes: "(max-width: 900px) 320px, 100vw" } : {}),
    });
  }
  return <ExploreClient initial={initial} initialFacets={facets} />;
}
