'use client';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import type { PublicEvent } from '@/lib/APIs/public';
import Event from '../../../events/Event';

/** The address may name the event itself (/user/events/its-name) or carry ?id= or ?eventId=, as older links do. */
function Read({ eventId, initial }: { eventId?: string; initial: PublicEvent | null }) {
  const q = useSearchParams();
  return <Event id={eventId || q.get('id') || q.get('eventId')} initial={initial} />;
}
export default function ViewEventPage({ eventId, initial = null }: { eventId?: string; initial?: PublicEvent | null }) {
  return <Suspense><Read eventId={eventId} initial={initial} /></Suspense>;
}
