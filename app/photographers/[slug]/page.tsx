import type { Metadata } from 'next';
import { scriptJson } from "@/lib/seo/safeHtml";
import { Suspense } from 'react';
import type { Photographer } from '@/lib/APIs/public';
import { notFound, redirect } from 'next/navigation';
import Profile, { ProfilePendingScreen } from '../profile/Profile';
import { around } from '../profile/around';
import {
  resolveSlug, fetchPhotographerForSeo, photographerUnavailableReason,
  absUrl, photographerUrl, SITE_URL, SITE_NAME,
} from '@/lib/seo/seo';
import { isInDirectory, isTestSlug } from '@/lib/seo/publicOnly';
import { photographerDescription, photographerJsonLd, photographerTitle } from '@/lib/seo/photographerFacts';

/**
 * Canonical SEO route for photographer profiles.
 *
 * Path: /photographers/{slug}
 *
 * Mirrors the metadata + JSON-LD already on
 * /user/photographers/view-profile?id=... but with a stable, search-engine
 * friendly URL. Middleware redirects the legacy route to here.
 */

export const dynamic = 'force-dynamic';

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const r = await resolveSlug('photographer', slug);
  if (!r) return { title: 'Photographer', description: `Book photographers on ${SITE_NAME}.` };
  // Awaiting approval: the backend sends no name, so there is nothing to show and nothing to index.
  if (r.pending) return { title: 'Profile pending', robots: { index: false, follow: false } };

  const p = await fetchPhotographerForSeo(r.id);
  if (!p) {
    // The slug resolves but the profile does not load. If it is awaiting approval (or gone), keep it out of search and
    // do not print the person's name in the title: they have not been approved to appear publicly. A passing outage
    // returns null from the check, so a good page never drops out of search by accident.
    const gone = await photographerUnavailableReason(r.id);
    return gone
      ? { title: gone === 'pending' ? 'Profile pending' : 'Photographer', robots: { index: false, follow: false } }
      : { title: r.title || 'Photographer' };
  }

  const title = photographerTitle(p);
  const description = photographerDescription(p);
  const image = absUrl(p.profilePicture) || absUrl(p.coverPicture);
  const url = photographerUrl(r.slug);

  return {
    title,
    description,
    // Not in our own directory: an unfinished profile or a test account. The page opens, but it is not offered in search.
    ...((await isInDirectory(r.id)) && !isTestSlug(r.slug) ? {} : { robots: { index: false, follow: true } }),
    alternates: { canonical: url },
    openGraph: {
      type: 'profile',
      siteName: SITE_NAME,
      title: `${title} | ${SITE_NAME}`,
      description,
      url,
      images: image ? [{ url: image }] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | ${SITE_NAME}`,
      description,
      images: image ? [image] : undefined,
    },
  };
}

export default async function Page({ params }: { params: Params }) {
  const { slug } = await params;
  const r = await resolveSlug('photographer', slug);
  if (!r) notFound();
  if (r.pending) return <ProfilePendingScreen />;
  if (r.redirect) redirect(photographerUrl(r.redirect));

  const person = fetchPhotographerForSeo(r.id);
  const [p, near] = await Promise.all([person, around(r.id, person as Promise<Photographer | null>)]);

  const jsonLd = p ? photographerJsonLd(p, photographerUrl(r.slug), SITE_URL, absUrl(p.profilePicture)) : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: scriptJson(jsonLd) }}
        />
      )}
      <Suspense fallback={null}>
        <Profile photographerId={r.id} {...near} />
      </Suspense>
    </>
  );
}
