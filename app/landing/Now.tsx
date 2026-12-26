'use client';
import Image from 'next/image';
import { useState, useSyncExternalStore } from 'react';
import type { PublicEvent } from '@/lib/APIs/public/get-events/route';
import { useLive } from '@/lib/live/liveNow';
import { eventEndMs, getEventStatus } from '@/lib/events/eventStatus';
import { useLanguage } from '../providers/LanguageProvider';
import type { ExploreItem } from '../explore/exploreApi';
import { useCopy } from './copy';
import Darkroom from './Darkroom';
import TearOff, { daysTo, today } from './TearOff';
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
  const [chosen, setChosen] = useState<string | null>(null);
  // The page is built ahead, so how long there is to wait is only counted in the visitor's own browser.
  const here = useSyncExternalStore(() => () => {}, () => true, () => false);

  const picked = pickEvents(list ?? []);
  const rows = picked.filter((r) => r.when === 'live' || r.when === 'soon'), gone = picked.filter((r) => r.when === 'past' || r.when === 'old');
  const date = (iso?: string) => {
    if (!iso) return null;
    const d = new Date(`${iso}T12:00:00`);
    return { day: d.getDate(), rest: new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(d) };
  };

  const top = rows.find((r) => r.ev.id === chosen) ?? rows[0], ev = top?.ev, day = ev?.eventDate;
  const left = here && day ? Math.max(0, daysTo(today(), day)) : null;
  const time = ev?.startTime ? String(ev.startTime).slice(0, 5) : null;
  const place = ev?.location?.split(',').slice(0, 2).join(',');

  return (
    <section className="ln-now" aria-labelledby="ln-now-title">
      <div className="nx">
        {ev?.eventPhoto && <div className="nx-glow" aria-hidden="true"><Image key={ev.id} src={ev.eventPhoto} alt="" fill sizes="64px" /></div>}
        <div className="ln-in">
          <div className="nx-top"><Title id="ln-now-title" text={rows[0]?.when === 'live' ? c.now.title : c.now.next} /><a className="ln-text" href="/user/events">{c.now.all}</a></div>
          <div className="nx-stage" data-day={day ? '' : undefined}>
            {day && <TearOff day={day} locale={locale} />}
            <div className="nx-side">
              {ev ? (
                <a key={ev.id} className="nx-ticket" data-when={top.when} href={`/user/events/view-event?id=${encodeURIComponent(ev.id)}`}>
                  <span className="nx-pic">{ev.eventPhoto && <Image src={ev.eventPhoto} alt="" fill sizes="(max-width: 767px) 92vw, 640px" />}</span>
                  <span className="nx-say">
                    <em>{top.when === 'live' ? c.now.live : c.now.soon}</em>
                    <strong>{ev.title}</strong>
                    <small>{[day && new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${day}T12:00:00`)), time && top.when === 'soon' && c.now.at(time), place].filter(Boolean).join(' · ')}</small>
                  </span>
                  <span className="nx-stub">
                    {top.when === 'live' ? <b className="nx-live"><i />{c.now.live}</b> : left === null ? null : <>{left > 0 && <b>{left}</b>}<span>{c.now.toGo(left)}</span></>}
                    <span className="nx-open">{top.when === 'live' ? c.now.watch : c.now.open}</span>
                  </span>
                </a>
              ) : (
                <div className="ln-blank"><p>{list ? c.now.none : c.now.error}</p>{list && <p className="ln-fine">{c.now.noneMore}</p>}</div>
              )}
              {ev && rows.length > 1 && (
                <div className="nx-pick" role="group" aria-label={c.now.choose}>
                  {rows.map((r) => (
                    <button key={r.ev.id} type="button" className="ck-keep-radius" aria-pressed={r.ev.id === ev.id} onClick={() => setChosen(r.ev.id)}>
                      <b>{r.when === 'live' ? <i className="nx-dot" /> : date(r.ev.eventDate)?.day}</b><span>{r.ev.title}</span>
                    </button>
                  ))}
                </div>
              )}
              {gone.length > 0 && (
                <div className="nx-gone">
                  <h3>{c.now.recent}</h3>
                  <ul>
                    {gone.map(({ ev: g, when }) => {
                      const d = date(g.eventDate);
                      return (
                        <li key={g.id}>
                          {/* The same door to an event's photos that the event page itself offers once it is over. */}
                          <a href={`/user/find-my-photos?eventId=${encodeURIComponent(g.id)}&eventTitle=${encodeURIComponent(g.title)}`}>
                            <span className="nx-print">{g.eventPhoto && <Image src={g.eventPhoto} alt="" fill sizes="120px" />}</span>
                            <span><strong>{g.title}</strong><small>{when === 'past' ? c.now.past : d ? `${d.day} ${d.rest}` : null}</small><em>{c.now.photos}</em></span>
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      {explore.length > 0 && <Darkroom items={spread(explore.filter((e) => e.thumbnailUrl)).slice(0, 9)} />}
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
