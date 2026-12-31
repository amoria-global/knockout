import type { Metadata } from 'next';
import { absUrl, fetchEventForSeo, SITE_NAME, SITE_URL } from '@/lib/seo/seo';
import { getEventStatus } from '@/lib/events/eventStatus';
import { HEARTFELT_LINE, sanitizeFrom, wishesOpen } from '@/lib/wishes/wishPage';
import { invitesOn } from '@/lib/wishes/wishInvites';
import { asMoments, isQuiet, isWedding, nameOf } from '@/lib/wishes/naming';
import { Naming } from '@/lib/wishes/Say';
import WishRoom from './WishRoom';

/**
 * The page a shared wish link or QR opens (also the mobile app's wish screen): the event's cover, date and title, an
 * optional "<Name> invited you" line, then the table where a wish is made (app/wishes/Table). Rendered on the server from the public event so chat apps get
 * the cover, title and the heartfelt line as a rich preview. An unpublished event answers "not available", so nothing about
 * it is shown, only that wishes are closed. Wishes go through the same endpoint and host approval as the event page's.
 */
export const dynamic = 'force-dynamic';

type Params = Promise<{ id: string }>;
type SP = Promise<{ [k: string]: string | string[] | undefined }>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const ev = await fetchEventForSeo(id);
  const say = (t: string) => (ev && !isWedding(nameOf(ev)) ? asMoments(t) : t), line = say(HEARTFELT_LINE), title = ev?.title ? `${say('Send a wish')} · ${ev.title}` : 'Send a wish';
  const image = absUrl(ev?.eventPhoto);
  const url = `${SITE_URL}/wish/${encodeURIComponent(id)}`;
  return {
    title,
    description: line,
    robots: { index: false, follow: true },
    alternates: { canonical: url },
    openGraph: { type: 'website', siteName: SITE_NAME, title, description: line, url, images: image ? [{ url: image }] : undefined },
    twitter: { card: 'summary_large_image', title, description: line, images: image ? [image] : undefined },
  };
}

export default async function WishPage({ params, searchParams }: { params: Params; searchParams: SP }) {
  const { id } = await params;
  const from = first((await searchParams).from);
  const ev = await fetchEventForSeo(id);
  const open = !!ev && wishesOpen(ev), allowed = invitesOn(ev?.allowWishInvites);
  return (
    <Naming event={ev ? nameOf(ev) : null}><WishRoom
      id={id} title={ev?.title ?? undefined} photo={ev ? absUrl(ev.eventPhoto) : undefined} date={ev?.eventDate ?? undefined} time={ev?.startTime ?? undefined}
      from={sanitizeFrom(from) || undefined} quiet={!!ev && isQuiet(nameOf(ev))} live={!!ev && getEventStatus(ev) === 'LIVE'} shut={!ev ? 'gone' : !open ? 'over' : !allowed ? 'off' : undefined}
    /></Naming>
  );
}
