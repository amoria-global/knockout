import Pass from '@/app/events/Pass';
import { staticPageMetadata } from '@/lib/seo/seo';

export const metadata = staticPageMetadata({ title: 'Choose Your Seats', description: 'Take a pass for a live event on Connekyt, for yourself or for your group.', path: '/user/events/join-package', index: false });

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await searchParams;
  return <Pass id={(Array.isArray(id) ? id[0] : id) || null} />;
}
