'use client';
import dynamic from 'next/dynamic';
import { useEffect, useMemo, useState } from 'react';
import type { PublicEvent } from '@/lib/APIs/public';
import type { PaginatedEvents } from '@/lib/APIs/public/get-events/route';
import { eventStartMs, isStartingSoon } from '@/lib/events/eventStatus';
import { THEME_SCRIPT, useThemedPage } from '@/lib/theme/theme';
import Navbar from '../components/navbar';
import Icon from '../explore/Icon';
import { useCalm } from '../landing/hooks';
import Notes from '../landing/Notes';
import Title from '../landing/Title';
import { sized } from '../user/photographers/crop';
import Clock from './Clock';
import { useEventsCopy, type EventsCopy } from './copy';
import { clockIn, dayIn, hrefOf, kindOf, photosOf, placeOf, priceOf, stateOf, WHENS, type When } from './facts';
import { useReminder } from './Remind';
import Stage from './Stage';
import { TABS, useEvents } from './useEvents';
import '../components/sizes.css';
import '../styles/base.css';
import './list.css';

const Footer = dynamic(() => import('../components/footer'));
/** How long an event stays on the big screen before the next one, and how many past events are shown at first. */
const STAY = 7000, FIRST = 8;
export const Mark = ({ on }: { on: boolean }) => <svg viewBox="0 0 24 24" width="20" height="20" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M6 4h12v16l-6-4.4L6 20z" /></svg>;
const hostOf = (e: PublicEvent) => (e.creator ? `${e.creator.firstName ?? ''} ${e.creator.lastName ?? ''}`.trim() : '') || e.eventOrganizer || '';
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export default function List({ initial }: { initial: PaginatedEvents | null }) {
  useThemedPage();
  const { c, locale } = useEventsCopy(), s = useEvents(initial), calm = useCalm();
  const [at, setAt] = useState(0), [still, setStill] = useState(false), [more, setMore] = useState(FIRST), [mine, setMine] = useState('');

  // On the big screen: what is live, else what comes next, else what has just been.
  const shows = useMemo(() => {
    const open = s.ordered.filter((e) => e.eventPhoto && stateOf(e) !== 'CANCELLED'), on = open.filter((e) => stateOf(e) === 'LIVE');
    return open.slice(0, Math.min(8, Math.max(5, on.length)));
  }, [s.ordered]);
  const i = Math.min(at, Math.max(0, shows.length - 1)), top = shows[i], state = top && stateOf(top), starts = top?.startTime && state === 'UPCOMING' ? eventStartMs(top) : null;
  const rm = useReminder(state === 'UPCOMING' ? top?.id : undefined, top?.title ?? '', c);
  useEffect(() => {
    if (still || calm || shows.length < 2) return;
    const t = setInterval(() => { if (!document.hidden) setAt((x) => (x + 1) % shows.length); }, STAY);
    return () => clearInterval(t);
  }, [still, calm, shows.length]);

  const line = (e: PublicEvent) => [dayIn(e.eventDate, locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) || c.dateOpen, clockIn(e.startTime, locale), placeOf(e.location)].filter(Boolean).join(' · ');
  const cardOf = { c, locale, geo: s.geo, kept: s.kept, onKeep: s.toggle, viewers: s.viewers };
  const { live, next, past } = s.by, shown = s.by[s.tab], nextUp = s.ordered.find((e) => stateOf(e) === 'UPCOMING');
  const kinds = s.wish.kind && !s.kinds.some((k) => same(k, s.wish.kind)) ? [...s.kinds, s.wish.kind] : s.kinds, places = s.wish.place && !s.places.includes(s.wish.place) ? [...s.places, s.wish.place] : s.places;

  const tickets = (title: string, events: PublicEvent[], id: string) => events.length > 0 && (
    <section className="eg" aria-labelledby={id}><Title id={id} text={title} /><ul className="et">{events.map((e) => <Ticket key={e.id} e={e} {...cardOf} />)}</ul></section>
  );
  const posters = (events: PublicEvent[]) => events.length > 0 && (
    <section className="eg" aria-labelledby="ev-past">
      <Title id="ev-past" text={c.past} /><p>{c.pastLine}</p>
      <ul className="ep">{events.slice(0, more).map((e) => <Poster key={e.id} e={e} {...cardOf} />)}</ul>
      {events.length > more && <p className="eg-more"><button type="button" className="ln-btn ln-btn-line" onClick={() => setMore(more + 12)}>{c.more(Math.min(12, events.length - more))}</button></p>}
    </section>
  );
  const nothing = (head: string, under: string, act?: { say: string; go: () => void }) => <div className="ln-blank el-none"><h2>{head}</h2><p>{under}</p>{act && <button type="button" className="ln-btn ln-btn-navy" onClick={act.go}>{act.say}</button>}</div>;
  const dark = () => nothing(c.empty.replace(/\*/g, ''), c.emptyLine);
  const missing = () => {
    if (s.asked) return nothing(c.none, c.noneLine, { say: c.clear, go: s.clear });
    if (s.tab === 'kept') return nothing(c.noneKept, c.noneKeptLine, { say: c.tabs.all, go: s.clear });
    if (s.tab === 'live') return nothing(c.noneLive, nextUp ? c.noneLiveLine(nextUp.title) : c.emptyLine, { say: nextUp ? c.tabs.next : c.tabs.all, go: () => s.show(nextUp ? 'next' : 'all') });
    return dark();
  };
  const results = () => {
    if (s.failed) return nothing(c.broken, c.brokenLine, { say: c.retry, go: s.retry });
    if (!s.ready) return <ul className="et" aria-hidden="true">{[0, 1, 2].map((x) => <li key={x} className="et-wait" />)}</ul>;
    if (!shown.length) return missing();
    if (s.tab === 'past') return posters(shown);
    if (s.tab !== 'all') return tickets(s.tab === 'live' ? c.onNow : s.tab === 'kept' ? c.kept : c.next, shown, `ev-${s.tab}`);
    return <>{tickets(c.onNow, live, 'ev-live')}{tickets(c.next, next, 'ev-next')}{posters(past)}</>;
  };

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Navbar themed />
      <main className="ln ev" data-no-translate="">
        <Stage shows={shows.map((e) => ({ id: e.id, title: e.title, photo: e.eventPhoto || null }))} at={i} onAt={(n) => { setAt(n); setStill(true); }} still={still} label={c.bring}
          over={top && (state === 'LIVE' ? <div className="ev-on"><b className="ev-live">{c.state.LIVE}</b></div> : undefined)}>
          <Words text={c.title} />
          {top ? (
            <div className="ev-now" key={top.id}>
              <p><b>{top.title}</b><span>{state === 'LIVE' && s.viewers[top.id] ? c.watching(s.viewers[top.id].toLocaleString(locale)) : line(top)}</span></p>
              <div className="ln-acts">
                {state === 'ENDED' ? <a className="ln-btn ln-btn-pink" href={photosOf(top)}>{c.photos}</a> : <a className="ln-btn ln-btn-pink" href={hrefOf(top)}>{state === 'LIVE' ? c.watch : c.see}</a>}
                {state === 'UPCOMING' && <button type="button" className="ln-btn ev-glass" aria-pressed={rm.on} disabled={rm.busy} onClick={rm.toggle}>{rm.on ? c.reminded : c.remind}</button>}
                {state === 'ENDED' && <a className="ln-btn ev-glass" href={hrefOf(top)}>{c.see}</a>}
                {shows.length > 1 && !calm && <button type="button" className="ev-hold ck-keep-radius" aria-label={still ? c.move : c.rest} title={still ? c.move : c.rest} onClick={() => setStill(!still)}><Icon name={still ? 'play' : 'pause'} size={17} solid={still} /></button>}
              </div>
            </div>
          ) : <p className="ev-line">{s.ready ? c.line : c.looking}</p>}
          {top && starts && <div className="ev-clock"><Clock key={top.id} to={starts} c={c} onZero={s.retry} /></div>}
        </Stage>
        {rm.view}

        <section className="el ln-in" aria-label={c.status}>
          <div className="el-tabs" role="group" aria-label={c.status}>
            {TABS.filter((t) => t !== 'kept' || s.kept.length > 0 || s.tab === 'kept').map((t) => (
              <button key={t} type="button" className="ck-keep-radius" aria-pressed={s.tab === t} data-live={(t === 'live' && live.length > 0) || undefined} onClick={() => { s.show(t); setMore(FIRST); }}>{c.tabs[t]}{t !== 'all' && s.by[t].length > 0 && <small>{s.by[t].length}</small>}</button>
            ))}
          </div>
          <div className="el-ask">
            <label className="el-find">
              <Icon name="search" />
              <input type="search" value={s.wish.text} placeholder={c.search} aria-label={c.search} enterKeyHint="search" autoComplete="off" spellCheck={false} onChange={(e) => s.change({ text: e.target.value })} />
              {s.wish.text && <button type="button" aria-label={c.wipe} onClick={() => s.change({ text: '' })}><Icon name="close" size={14} /></button>}
            </label>
            {(kinds.length > 1 || s.wish.kind) && (
              <select aria-label={c.kindLabel} data-on={!!s.wish.kind || undefined} value={kinds.find((k) => same(k, s.wish.kind)) ?? ''} onChange={(e) => s.change({ kind: e.target.value })}>
                <option value="">{c.kind}</option>{kinds.map((k) => <option key={k} value={k}>{c.kindName(k)}</option>)}
              </select>
            )}
            {(places.length > 1 || s.wish.place) && (
              <select aria-label={c.placeLabel} data-on={!!s.wish.place || undefined} value={s.wish.place} onChange={(e) => s.change({ place: e.target.value })}>
                <option value="">{c.place}</option>{places.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            )}
            <select aria-label={c.whenLabel} data-on={s.wish.when !== 'all' || undefined} value={s.wish.when} onChange={(e) => s.change({ when: e.target.value as When })}>{WHENS.map((w) => <option key={w} value={w}>{c.when[w]}</option>)}</select>
            {s.asked && <button type="button" className="ln-text" onClick={s.clear}>{c.clear}</button>}
          </div>
          <p className="ln-hear" role="status">{s.ready ? c.found(shown.length) : c.looking}</p>
          {results()}
        </section>

        <section className="ey ln-in" aria-labelledby="ev-yours">
          <div>
            <Title id="ev-yours" text={c.yours} /><p>{c.yoursLine}</p>
            <label className="fld">{c.yoursLabel}<input value={mine} maxLength={42} placeholder={c.yoursHint} autoComplete="off" onChange={(e) => setMine(e.target.value.replace(/(^|\s)\p{Ll}/gu, (x) => x.toUpperCase()))} /></label>
            <a className="ln-btn ln-btn-pink" href="/user/photographers?post=1">{c.yoursGo}</a>
          </div>
          <Stage shows={[]} small over={<b className="ey-name" data-long={mine.length > 18 || undefined}>{mine.trim() || c.yoursTry}</b>} />
        </section>
        <section className="eh ln-in" aria-labelledby="ev-how"><Title id="ev-how" text={c.how} /><Notes list={c.notes} /></section>
      </main>
      <Footer />
    </>
  );
}

/** The heading stands on the dark crowd, by day too, so its pen has one light colour. */
const Words = ({ text }: { text: string }) => <h1>{text.split(/(\*[^*]+\*)/).map((x, i) => (x[0] === '*' ? <em key={i} className="ln-ink ev-ink">{x.slice(1, -1)}</em> : x))}</h1>;

interface CardProps { e: PublicEvent; c: EventsCopy; locale: string; geo: ReturnType<typeof useEvents>['geo']; kept: string[]; onKeep: (id: string) => void; viewers: Record<string, number> }
function Keep({ e, c, kept, onKeep }: Pick<CardProps, 'e' | 'c' | 'kept' | 'onKeep'>) {
  const on = kept.includes(e.id);
  return <button type="button" className="ev-keep ck-keep-radius" aria-pressed={on} aria-label={on ? c.unkeep(e.title) : c.keep(e.title)} onClick={() => onKeep(e.id)}><Mark on={on} /></button>;
}
/** The whole picture, on a soft copy of itself, whatever its shape. */
const Picture = ({ url, w }: { url?: string; w: 640 | 828 }) => (url ? <><img src={sized(url, 128)} alt="" aria-hidden="true" /><img src={sized(url, w)} alt="" loading="lazy" /></> : null);

/** What is on or still to come: a ticket. The stub with the day comes loose when somebody reaches for it. */
function Ticket({ e, c, locale, geo, kept, onKeep, viewers }: CardProps) {
  const state = stateOf(e), price = priceOf(e, geo[e.id]), host = hostOf(e), kind = kindOf(e), soon = isStartingSoon(e);
  return (
    <li className="tk" data-state={state}>
      <p className="tk-stub">{e.eventDate ? <><span>{dayIn(e.eventDate, locale, { weekday: 'long' })}</span><b>{dayIn(e.eventDate, locale, { day: 'numeric' })}</b><span>{dayIn(e.eventDate, locale, { month: 'long', year: 'numeric' })}</span></> : <span>{c.dateOpen}</span>}</p>
      <div className="tk-pic"><Picture url={e.eventPhoto} w={828} />{(state !== 'UPCOMING' || soon) && <em data-live={state === 'LIVE' || undefined}>{state === 'UPCOMING' ? c.soon : c.state[state]}</em>}</div>
      <div className="tk-text">
        <h3><a href={hrefOf(e)}>{e.title}</a></h3>
        <p>{[state === 'LIVE' && viewers[e.id] ? c.watching(viewers[e.id].toLocaleString(locale)) : clockIn(e.startTime, locale), placeOf(e.location), kind && c.kindName(kind)].filter(Boolean).join(' · ')}</p>
        {host && <p className="tk-host">{c.from} {host}</p>}
        <div><strong data-closed={price.is === 'closed' || undefined}>{price.is === 'closed' ? c.closed : price.is === 'free' ? c.free : price.text}</strong><span className="ln-btn ln-btn-2 ln-btn-navy ln-like" aria-hidden="true">{state === 'LIVE' ? c.watch : c.see}</span></div>
      </div>
      <Keep e={e} c={c} kept={kept} onKeep={onKeep} />
    </li>
  );
}

/** What has been: its poster, and the way to the photos somebody is in. */
function Poster({ e, c, locale, kept, onKeep }: CardProps) {
  const off = stateOf(e) === 'CANCELLED';
  return (
    <li className="po">
      <a href={hrefOf(e)}><span className="po-pic"><Picture url={e.eventPhoto} w={640} /></span><h3>{e.title}</h3><p>{[dayIn(e.eventDate, locale, { day: 'numeric', month: 'long', year: 'numeric' }), off && c.state.CANCELLED].filter(Boolean).join(' · ')}</p></a>
      {!off && <a className="ln-btn ln-btn-2 ln-btn-line" href={photosOf(e)} aria-label={`${c.photos}, ${e.title}`}><Icon name="search" size={16} />{c.photos}</a>}
      <Keep e={e} c={c} kept={kept} onKeep={onKeep} />
    </li>
  );
}
