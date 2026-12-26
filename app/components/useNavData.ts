'use client';
import { useEffect, useMemo, useState } from 'react';
import { getPhotographerFilterOptions } from '@/lib/APIs/public';
import type { PublicEvent } from '@/lib/APIs/public/get-events/route';
import { getEventStatus } from '@/lib/events/eventStatus';
import { askNow, useLive } from '@/lib/live/liveNow';
import type { NavPictures } from '@/lib/nav/navPictures';

export interface EventKind { value: string; live: boolean; photo: string | null }

/** The kinds of event that have something to show, live ones first. Events that ended more than two days ago are left out, as on the events page. */
export function eventKinds(all: PublicEvent[], now = Date.now()): { kinds: EventKind[]; anyLive: boolean } {
  const twoDaysAgo = now - 2 * 24 * 60 * 60 * 1000;
  const kinds = new Map<string, { live: boolean; photo: string | null }>();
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
    const known = kinds.get(name);
    // The live event's own cover stands for its kind.
    if (name) kinds.set(name, { live: live || (known?.live ?? false), photo: (live ? ev.eventPhoto : null) || known?.photo || ev.eventPhoto || null });
  }
  return { kinds: [...kinds].map(([value, k]) => ({ value, ...k })).sort((a, b) => Number(b.live) - Number(a.live)), anyLive };
}

/** The next events by name, for when no kind of event is known: not every event has been given one. */
export function nextEvents(all: PublicEvent[], max = 4): { id: string; title: string; photo: string | null }[] {
  return all.filter((ev) => getEventStatus(ev) !== 'ENDED')
    .sort((a, b) => String(a.eventDate ?? '9').localeCompare(String(b.eventDate ?? '9')))
    .slice(0, max).map((ev) => ({ id: ev.id, title: ev.title, photo: ev.eventPhoto || null }));
}

/** What the navbar shows that is not fixed: the kinds of photography on offer and the events listed, from the one live source. */
export function useNavData() {
  const [photography, setPhotography] = useState<string[]>([]);
  const [pictures, setPictures] = useState<NavPictures | null>(null);
  const { events: all } = useLive();
  useEffect(() => {
    let gone = false;
    getPhotographerFilterOptions().then((r) => { if (!gone) setPhotography(r.data?.categories ?? []); }).catch(() => {});
    // Only the wide bar has room for pictures.
    if (window.matchMedia('(min-width: 1180px)').matches) fetch('/api/nav-pictures').then((r) => (r.ok ? r.json() : null)).then((p) => { if (!gone) setPictures(p); }).catch(() => {});
    return () => { gone = true; };
  }, []);
  const { events, next } = useMemo(() => ({ events: all ? eventKinds(all).kinds : null, next: all ? nextEvents(all) : [] }), [all]);
  return { photography, events, next, pictures, read: askNow };
}
