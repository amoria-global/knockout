import { redirect } from 'next/navigation';

/**
 * Booking used to have a page of its own. Old links (emails, the app, a login that was asked for on the way) now open the photographer
 * with the booking window, where everything can be chosen and nobody has to log in first.
 */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams, first = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v) ?? '', id = first(q.id), pack = first(q.packageId);
  redirect(id ? `/user/photographers/view-profile?${new URLSearchParams({ id, book: '1', ...(pack ? { package: pack } : {}) })}` : '/user/photographers');
}
