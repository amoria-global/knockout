'use client';
import Image from 'next/image';
import { useRef } from 'react';
import type { PublicEvent } from '@/lib/APIs/public/get-events/route';
import { useLive } from '@/lib/live/liveNow';
import { eventEndMs, getEventStatus } from '@/lib/events/eventStatus';
import { useLanguage } from '../providers/LanguageProvider';
import { money, type ExploreItem } from '../explore/exploreApi';
import { useCopy } from './copy';
import Title from './Title';

const DAY = 86_400_000;
type When = 'live' | 'soon' | 'past' | 'old';

/** Which events to show: live first, then the next ones, four at most, and after them up to three that ended lately. */
export function pickEvents(events: PublicEvent[], now = Date.now()): { ev: PublicEvent; when: When }[] {
  const at = (e: PublicEvent) => (e.eventDate ? new Date(`${e.eventDate}T12:00:00`).getTime() : NaN);
  const rows = events.flatMap((ev): { ev: PublicEvent; when: When }[] => {
    const status = getEventStatus(ev);
    if (status === 'LIVE') return [{ ev, when: 'live' }];
    if (status === 'ENDED' || at(ev) < now - DAY) {
      // "Just ended" is true for two days. After that it is simply a past event.
      const over = eventEndMs(ev) ?? at(ev);
      return at(ev) > now - 45 * DAY ? [{ ev, when: over > now - 2 * DAY ? 'past' : 'old' }] : [];
    }
    return [{ ev, when: 'soon' }];
  });
  const rank = { live: 0, soon: 1, past: 2, old: 3 };
  rows.sort((a, b) => rank[a.when] - rank[b.when] || (rank[a.when] > 1 ? at(b.ev) - at(a.ev) : at(a.ev) - at(b.ev)));
  return [...rows.filter((r) => rank[r.when] < 2).slice(0, 4), ...rows.filter((r) => rank[r.when] > 1).slice(0, 3)];
}

export default function Now({ events, explore }: { events: PublicEvent[] | null; explore: ExploreItem[] }) {
  const c = useCopy();
  const { locale } = useLanguage();
  // Live events come from the one live source, so this list and the alert can never disagree.
  const { events: fresh } = useLive();
  const list = fresh ?? events;
  const hang = useRef<HTMLUListElement>(null);
  const slide = (by: number) => hang.current?.scrollBy({ left: by * hang.current.clientWidth * 0.8, behavior: 'smooth' });

  const picked = pickEvents(list ?? []);
  const rows = picked.filter((r) => r.when === 'live' || r.when === 'soon'), gone = picked.filter((r) => r.when === 'past' || r.when === 'old');
  const date = (iso?: string) => {
    if (!iso) return null;
    const d = new Date(`${iso}T12:00:00`);
    return { day: d.getDate(), rest: new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(d) };
  };

  return (
    <section className="ln-now" aria-labelledby="ln-now-title">
      <div className="ln-in">
        <Title id="ln-now-title" text={rows[0]?.when === 'live' ? c.now.title : c.now.next} />
        {rows.length ? (
          <ul className="ln-cal">
            {rows.map(({ ev, when }) => {
              const d = date(ev.eventDate);
              return (
                <li key={ev.id}>
                  <a href={`/user/events/view-event?id=${encodeURIComponent(ev.id)}`} data-when={when}>
                    <span className="ln-cal-day">{d ? <><b>{d.day}</b>{d.rest}</> : null}</span>
                    <span className="ln-cal-say"><em>{when === 'live' ? c.now.live : c.now.soon}</em><strong>{ev.title}</strong>{ev.location ? <small>{ev.location.split(',').slice(0, 2).join(',')}</small> : null}</span>
                    {ev.eventPhoto && <span className="ln-cal-pic"><Image src={ev.eventPhoto} alt="" fill sizes="(max-width: 767px) 92vw, 260px" /></span>}
                  </a>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="ln-blank"><p>{list ? c.now.none : c.now.error}</p>{list && <p className="ln-fine">{c.now.noneMore}</p>}</div>
        )}
        <a className="ln-text" href="/user/events">{c.now.all}</a>
        {gone.length > 0 && (
          <div className="ln-gone">
            <h3>{c.now.recent}</h3>
            <ul>
              {gone.map(({ ev, when }) => {
                const d = date(ev.eventDate);
                return (
                  <li key={ev.id}>
                    {/* The same door to an event's photos that the event page itself offers once it is over. */}
                    <a href={`/user/find-my-photos?eventId=${encodeURIComponent(ev.id)}&eventTitle=${encodeURIComponent(ev.title)}`}>
                      <span className="ln-gone-pic">{ev.eventPhoto && <Image src={ev.eventPhoto} alt="" fill sizes="80px" />}</span>
                      <span><strong>{ev.title}</strong><small>{when === 'past' ? c.now.past : d ? `${d.day} ${d.rest}` : null}</small> <em>{c.now.photos}</em></span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
      {explore.length > 0 && (
        <div className="ln-expl">
          <div className="ln-in ln-expl-top"><h3>{c.now.explore}</h3><p>{c.now.exploreLine}</p><a className="ln-text" href="/explore">{c.now.exploreAll}</a>
            <span className="ln-slide"><button type="button" aria-label={c.now.before} onClick={() => slide(-1)}>‹</button><button type="button" aria-label={c.now.after} onClick={() => slide(1)}>›</button></span></div>
          <ul ref={hang} className="ln-hang" tabIndex={0} aria-label={c.now.explore}>
            {spread(explore.filter((e) => e.thumbnailUrl)).slice(0, 9).map((it) => (
              <li key={it.id} style={{ aspectRatio: String(it.aspectRatio || 0.75) }}>
                <a href={`/explore/${it.id}`} aria-label={[it.price?.amount != null && money(it.price.amount, it.price.currency), it.title, it.creator?.name && `${c.now.by} ${it.creator.name}`].filter(Boolean).join(', ')}>
                  <Image src={it.thumbnailUrl!} alt="" fill sizes="300px" />
                  {it.price?.amount != null && <span>{money(it.price.amount, it.price.currency)}</span>}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Takes turns between albums, so one album does not fill the wall. */
function spread(items: ExploreItem[]): ExploreItem[] {
  const by = new Map<string, ExploreItem[]>();
  for (const it of items) by.set(it.album?.id ?? it.id, [...(by.get(it.album?.id ?? it.id) ?? []), it]);
  const out: ExploreItem[] = [];
  for (let i = 0; out.length < items.length; i++) for (const g of by.values()) if (g[i]) out.push(g[i]);
  return out;
}
