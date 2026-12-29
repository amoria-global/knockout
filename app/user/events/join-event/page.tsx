import { Suspense } from 'react';
import Door from '@/app/events/Door';
import { staticPageMetadata } from '@/lib/seo/seo';

export const metadata = staticPageMetadata({ title: 'Join An Event', description: 'Go in with the code of your host, or find the event you were invited to on Connekyt.', path: '/user/events/join-event', index: false });

export default function Page() {
  return <Suspense><Door /></Suspense>;
}
