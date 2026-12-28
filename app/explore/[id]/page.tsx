import type { Metadata } from "next";
import ExploreClient from "../ExploreClient";
import { BACKEND_BASE, feedUrl, type ExploreItem, type Facets } from "../exploreApi";
import { niceName } from "../exploreTitles";

/** /explore/<id> is the same page with that item's viewer open. Closing it goes back to /explore. */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params, alternates = { canonical: `/explore/${encodeURIComponent(id)}` };
  try {
    const res = await fetch(`${BACKEND_BASE}/api/public/explore/items/${encodeURIComponent(id)}?currency=USD`, { next: { revalidate: 300 } });
    const body = await res.json(), it = body?.data as ExploreItem;
    if (!res.ok || body?.action !== 1 || !it?.title) throw new Error("not there");
    const by = niceName(it.creator.name), title = `${it.title.trim()} by ${by}`;
    const description = `${it.mediaType === "VIDEO" ? "A clip" : "A photo"} by ${by}, for sale on Connekyt Explore. See the preview and get the original by email.`;
    // The preview carries the photographer's mark; the original is never named here.
    return { title, description, alternates, openGraph: { title, description, type: "website", ...(it.previewUrl ? { images: [{ url: it.previewUrl, alt: title }] } : {}) } };
  } catch { return { title: "Explore · Connekyt", alternates }; }
}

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

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [initial, facets] = await Promise.all([firstPage(), firstFacets()]);
  return <ExploreClient initial={initial} initialFacets={facets} initialItemId={id} />;
}
