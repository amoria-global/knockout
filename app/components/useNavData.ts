'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getPublicEvents, getPhotographerFilterOptions } from '@/lib/APIs/public';
import type { PublicEvent } from '@/lib/APIs/public/get-events/route';
import { getEventStatus } from '@/lib/events/eventStatus';

export interface EventKind { value: string; live: boolean }

/** The kinds of event that have something to show, live ones first. Events that ended more than two days ago are left out, as on the events page. */
export function eventKinds(all: PublicEvent[], now = Date.now()): { kinds: EventKind[]; anyLive: boolean } {
  const twoDaysAgo = now - 2 * 24 * 60 * 60 * 1000;
  const kinds = new Map<string, boolean>();
  let anyLive = false;
  for (const ev of all) {
    if (getEventStatus(ev) === 'ENDED') {
      const ts = new Date(ev.updatedAt || ev.eventDate || NaN).getTime();
      if (!isNaN(ts) && ts <= twoDaysAgo) continue;
    }
    const stream = String((ev as unknown as Record<string, unknown>).streamStatus ?? '');
    const live = ev.eventStatus?.toLowerCase() === 'ongoing' && stream !== 'ended' && (ev.hasLiveStream === true || ['live', 'started', 'streaming'].includes(stream));
    anyLive ||= live;
    const name = (ev.eventCategory?.name || '').toLowerCase().trim();
    if (name) kinds.set(name, live || (kinds.get(name) ?? false));
  }
  return { kinds: [...kinds].map(([value, live]) => ({ value, live })).sort((a, b) => Number(b.live) - Number(a.live)), anyLive };
}

/** The next events by name, for when no kind of event is known: not every event has been given one. */
export function nextEvents(all: PublicEvent[], max = 4): { id: string; title: string }[] {
  return all.filter((ev) => getEventStatus(ev) !== 'ENDED')
    .sort((a, b) => String(a.eventDate ?? '9').localeCompare(String(b.eventDate ?? '9')))
    .slice(0, max).map((ev) => ({ id: ev.id, title: ev.title }));
}

/** What the navbar shows that is not fixed: the kinds of photography on offer, the kinds of event listed, and whether something is live. */
export function useNavData() {
  const [photography, setPhotography] = useState<string[]>([]);
  const [events, setEvents] = useState<EventKind[] | null>(null);
  const [next, setNext] = useState<{ id: string; title: string }[]>([]);
  const [anyLive, setAnyLive] = useState(false);
  const asked = useRef(0);

  const read = useCallback(async () => {
    if (document.hidden || Date.now() - asked.current < 5000) return;
    asked.current = Date.now();
    const res = await getPublicEvents({ size: 100 }).catch(() => null);
    if (!res?.success || !res.data) return;
    const found = eventKinds(res.data.content);
    setEvents(found.kinds);
    setNext(nextEvents(res.data.content));
    setAnyLive(found.anyLive);
  }, []);

  useEffect(() => {
    let gone = false;
    getPhotographerFilterOptions().then((r) => { if (!gone) setPhotography(r.data?.categories ?? []); }).catch(() => {});
    // The first read waits until the page has painted, so it does not compete with the page's own pictures.
    const first = setTimeout(read, 3500);
    const again = setInterval(read, 30000);
    return () => { gone = true; clearTimeout(first); clearInterval(again); };
  }, [read]);

  return { photography, events, next, anyLive, read };
}
