'use client';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { PublicEvent } from '@/lib/APIs/public';
import { calendarUrl } from '@/lib/events/eventWhen';
import { eventStartMs } from '@/lib/events/eventStatus';
import { hostRows } from '@/lib/events/hostRows';
import { publicDescription } from '@/lib/events/publicDescription';
import { THEME_SCRIPT, useThemedPage } from '@/lib/theme/theme';
import { niceName } from '../explore/exploreTitles';
import { isQuiet, lookOf, nameOf } from '@/lib/wishes/naming';
import { Naming } from '@/lib/wishes/Say';
import { invitesOn } from '@/lib/wishes/wishInvites';
import Navbar from '../components/navbar';
import RegionBlockedNotice from '../components/RegionBlockedNotice';
import Icon from '../explore/Icon';
import { useSeen } from '../landing/hooks';
import Title from '../landing/Title';
import { sized } from '../user/photographers/crop';
import Clock from './Clock';
import { useEventsCopy } from './copy';
import { useEventCopy } from './eventCopy';
import EventWindows from './EventWindows';
import { clockIn, dayIn, hereClock, hrefOf, kindOf, placeOf } from './facts';
import { Mark } from './List';
import { useReminder } from './Remind';
import Stage from './Stage';
import { useWishWords } from '../wishes/copy';
import { useEvent } from './useEvent';
import { useKept } from './useEvents';
import '../components/sizes.css';
import '../styles/base.css';
import './list.css';
import './event.css';

const never = () => () => {};

const Footer = dynamic(() => import('../components/footer'));
const Wishes = dynamic(() => import('../wishes/Table'));

/**
 * One event, in the same hall as the list: its picture on the wall, the clock running on it, and the one thing to do under it. Below stands
 * what somebody wants to know before they come, with the ticket beside it.
 */
export default function Event({ id, initial }: { id: string | null; initial: PublicEvent | null }) {
  useThemedPage();
  const { c: w, locale } = useEventsCopy(), c = useEventCopy(), s = useEvent(id, initial, c), { kept, toggle } = useKept(), e = s.e, { c: wish } = useWishWords(e ? nameOf(e) : null);
  const rm = useReminder(s.state === 'UPCOMING' ? e?.id : undefined, e?.title ?? '', w), [note, setNote] = useState(''), [all, setAll] = useState(false);
  const acts = useRef<HTMLDivElement>(null), near = useSeen(acts, { margin: '-64px 0px 0px 0px' }), ticket = useRef<HTMLElement>(null), atTicket = useSeen(ticket, { threshold: .5 });
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 3200); return () => clearTimeout(t); }, [note]);
  // The link and the QR code for wishes open the page with ?tab=wishes.
  useEffect(() => { if (s.wishes && e) { const t = setTimeout(() => document.getElementById('wishes')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 600); return () => clearTimeout(t); } }, [s.wishes, !!e]); // eslint-disable-line react-hooks/exhaustive-deps

  const shell = (inside: React.ReactNode) => <><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /><Navbar themed /><main className="ln ev oe" data-no-translate="" aria-busy={!s.checked} style={s.checked ? undefined : { pointerEvents: 'none' }}>{inside}</main><Footer /></>;
  if (s.block) return shell(<RegionBlockedNotice block={s.block} onRetry={() => window.location.reload()} />);
  if (!e) {
    const f = s.failure;
    return shell(<Stage shows={[]}>{f ? <><h1>{c.miss[f][0]}</h1><p className="ev-line">{c.miss[f][1]}</p><div className="ln-acts oe-miss">{f !== 'not-found' && <button type="button" className="ln-btn ln-btn-pink" onClick={s.retry}>{c.retry}</button>}<a className="ln-btn ev-glass" href="/user/events">{c.back}</a></div></> : <p className="ev-line oe-wait" role="status">{w.looking}</p>}</Stage>);
  }

  // The server does not know the visitor's clock. Written there, it was another time than theirs, and the whole page was drawn twice.
  const onPhone = useSyncExternalStore(never, () => true, () => false);
  const { state, way } = s, starts = e.startTime && state === 'UPCOMING' ? eventStartMs(e) : null, day = dayIn(e.eventDate, locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), from = clockIn(e.startTime, locale), to = clockIn(e.endTime, locale), here = onPhone ? hereClock(e, locale) : '';
  const about = publicDescription(e.description), long = about.length > 420, tags = (e.eventTags ?? '').split(/[,#]/).map((x) => x.trim()).filter(Boolean).slice(0, 8), saved = kept.includes(e.id), kind = kindOf(e);
  const person = e.photographer as { id?: string; firstName?: string; lastName?: string; profilePicture?: string } | undefined;
  const hosts = hostRows({ creator: e.creator, eventOrganizer: e.eventOrganizer, photographerId: person?.id, photographerName: person ? `${person.firstName ?? ''} ${person.lastName ?? ''}`.trim() : undefined, photographerImage: person?.profilePicture });
  const agenda = state === 'UPCOMING' ? calendarUrl({ ...e, title: e.title, location: e.location }) : null;
  const share = async () => {
    const url = window.location.href.split('?reserved')[0];
    if (navigator.share) try { await navigator.share({ title: e.title, text: c.shareText(e.title), url }); return; } catch (x) { if ((x as Error).name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); setNote(c.copied); } catch { /* neither is allowed here */ }
  };
  const main = (block = false) => {
    const cls = `ln-btn ln-btn-pink${block ? ' oe-wide' : ''}`;
    if (!way) return null;
    if (way === 'seat') return <p className="oe-seat"><Icon name="check" size={19} />{c.seated}</p>;
    if (way === 'remind') return <button type="button" className={cls} aria-pressed={rm.on} disabled={rm.busy} onClick={rm.toggle}>{rm.on ? <><Icon name="check" size={18} />{w.reminded}</> : w.remind}</button>;
    return <a className={cls} href={way.href} onClick={(x) => { if (s.place?.allowed === false && state === 'UPCOMING') { x.preventDefault(); s.show('place'); } }}>{way.say}</a>;
  };
  const wishes = state === 'UPCOMING' || state === 'LIVE', toWishes = () => document.getElementById('wishes')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const sign = lookOf(nameOf(e)) === 'love' ? <i aria-hidden="true" /> : <Icon name="pen" size={20} />;
  const cost = !s.paid ? c.free : `${s.currency} ${s.price.toLocaleString('en-US')}`;

  return shell(
    <>
      <Stage shows={[{ id: e.id, title: e.title, photo: e.eventPhoto || null }]} quiet={isQuiet(nameOf(e))}
        over={s.left !== null ? <div className="oe-doors" role="status"><b>{c.doors}</b><span key={s.left}>{c.going(s.left)}</span><p><button type="button" className="ln-btn ev-glass" onClick={s.stay}>{c.stay}</button></p></div>
          : state === 'LIVE' ? <div className="ev-on"><b className="ev-live">{w.state.LIVE}</b></div> : undefined}>
        <a className="oe-back" href="/user/events"><Icon name="left" size={18} />{c.back}</a>
        <h1 className="oe-title" data-long={e.title.length > 34 || undefined}>{e.title}</h1>
        <p className="ev-line">{[state !== 'UPCOMING' && w.state[state!], state === 'LIVE' && s.viewers ? w.watching(s.viewers.toLocaleString(locale)) : day, state === 'UPCOMING' && from, placeOf(e.location)].filter(Boolean).join(' · ')}</p>
        {starts && <div className="ev-clock"><Clock to={starts} c={w} onZero={s.retry} /></div>}
        <div className="ln-acts oe-acts" ref={acts}>
          {main()}
          {wishes && <button type="button" className="ln-btn ev-glass oe-love" onClick={toWishes}>{sign}{wish.hero}</button>}
          {state === 'UPCOMING' && way !== 'remind' && <button type="button" className="ln-btn ev-glass" aria-pressed={rm.on} disabled={rm.busy} onClick={rm.toggle}>{rm.on ? w.reminded : w.remind}</button>}
          <button type="button" className="ev-hold ck-keep-radius" aria-label={c.share} title={c.share} onClick={share}><Icon name="share" /></button>
          <button type="button" className="ev-hold ck-keep-radius" aria-pressed={saved} aria-label={saved ? w.unkeep(e.title) : w.keep(e.title)} title={saved ? w.unkeep(e.title) : w.keep(e.title)} onClick={() => toggle(e.id)}><Mark on={saved} /></button>
        </div>
      </Stage>

      {/* Wishes come before the facts: they are what somebody can give to the people of this event, and only before it ends. */}
      {wishes && <Naming event={nameOf(e)}><Wishes event={{ id: e.id, title: e.title, photo: e.eventPhoto || null, day }} live={state === 'LIVE'} invites={invitesOn(e.allowWishInvites)} /></Naming>}

      <div className="ln-in oe-body">
        <div className="oe-main">
          <dl className="oe-facts">
            <div><dt>{c.when}</dt><dd><b>{day || c.noDate}</b>{from && <span>{to ? `${from} - ${to}` : from}, {c.kigali}</span>}{here && state === 'UPCOMING' && <span>{c.here(here)}</span>}{agenda && <a className="ln-text" href={agenda} target="_blank" rel="noopener noreferrer">{c.calendar}</a>}</dd></div>
            <div><dt>{c.where}</dt><dd><b>{placeOf(e.location) || c.online}</b>{e.location && placeOf(e.location) !== e.location && <span>{e.location}</span>}{!!e.maxGuests && e.maxGuests > 0 && <span>{c.guests(e.maxGuests.toLocaleString(locale))}</span>}{e.location && <a className="ln-text" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.location)}`} target="_blank" rel="noopener noreferrer">{c.map}</a>}</dd></div>
            {hosts.length > 0 && <div><dt>{c.host}</dt><dd>{hosts.map((h) => (
              <span key={h.key} className="oe-host">
                <i>{h.image && !h.image.includes('/null') ? <img src={sized(h.image, 128)} alt="" /> : h.name.charAt(0)}</i>
                <span><b>{niceName(h.name)}</b><small>{h.roles.map((r) => c.roles[r]).join(', ')}</small></span>
                {h.photographerId && <a className="ln-text" href={`/user/photographers/view-profile?id=${encodeURIComponent(h.photographerId)}`}>{c.work}</a>}
              </span>
            ))}</dd></div>}
          </dl>
          {(about || tags.length > 0 || kind) && (
            <section className="oe-about" aria-labelledby="oe-about">
              <Title id="oe-about" text={state === 'ENDED' ? c.aboutPast : c.about} />
              {about && <p data-cut={(long && !all) || undefined}>{about}</p>}
              {long && <button type="button" className="ln-text" aria-expanded={all} onClick={() => setAll(!all)}>{all ? c.less : c.more}</button>}
              {(tags.length > 0 || kind) && <ul className="oe-tags" aria-label={c.tags}>{[...new Set([kind && w.kindName(kind), ...tags].filter(Boolean))].map((x) => <li key={x}>{x}</li>)}</ul>}
            </section>
          )}
        </div>

        <aside className="oe-ticket" ref={ticket}>
          <div className="oe-t-top">
            <small>{state === 'CANCELLED' ? w.state.CANCELLED : state === 'ENDED' ? c.ended : s.seat ? c.yours : s.paid ? c.price : c.entry}</small>
            {state === 'CANCELLED' ? <><b className="oe-t-say">{c.cancelled}</b><p>{c.cancelledLine}</p></>
              : state === 'ENDED' ? <p>{c.endedLine}</p>
                : <><b data-long={cost.length > 11 || undefined}>{cost}</b><p>{s.seat ? c.seatedLine : s.paid ? c.pay : s.coded ? c.freeCode : c.freeLine}</p></>}
          </div>
          <div className="oe-t-low">
            {state === 'CANCELLED' ? <a className="ln-btn ln-btn-navy oe-wide" href="/user/contact_us">{c.help}</a> : main(true)}
            {s.seat && s.pass && (state === 'LIVE' || state === 'UPCOMING') && <button type="button" className="ln-btn ln-btn-line oe-wide" onClick={() => s.show('pass')}>{c.groupPass}</button>}
            {s.mayClaim && <button type="button" className="ln-text" onClick={() => s.show('paid')}>{c.had}</button>}
            {s.mayClaim && <button type="button" className="ln-text" onClick={() => s.show('code')}>{c.hasCode}</button>}
            {state !== 'CANCELLED' && <a className="ln-text" href={`/user/donations?eventId=${encodeURIComponent(e.id)}`}>{state === 'ENDED' ? c.giveAfter : c.give}</a>}
          </div>
        </aside>
      </div>

      {s.others.length > 0 && (
        <section className="ln-in oe-others" aria-labelledby="oe-others">
          <div><Title id="oe-others" text={c.others} /><a className="ln-text" href="/user/events">{c.all}</a></div>
          <ul className="ep">{s.others.slice(0, 4).map((x) => <li key={x.id} className="po"><a href={hrefOf(x)}><span className="po-pic">{x.eventPhoto && <><img src={sized(x.eventPhoto, 128)} alt="" aria-hidden="true" /><img src={sized(x.eventPhoto, 640)} alt="" loading="lazy" /></>}</span><h3>{x.title}</h3><p>{dayIn(x.eventDate, locale, { day: 'numeric', month: 'long', year: 'numeric' })}</p></a></li>)}</ul>
        </section>
      )}

      {way && way !== 'seat' && <div className="oe-dock" data-on={(!near && !atTicket) || undefined} inert={near || atTicket}><p><b>{e.title}</b>{state !== 'ENDED' && <span>{cost}</span>}</p>{wishes && <button type="button" className="oe-heart ck-keep-radius" aria-label={wish.hero} title={wish.hero} onClick={toWishes}>{sign}</button>}{main()}</div>}
      <EventWindows s={s} e={e} c={c} locale={locale} />
      {rm.view}
      {note && <p className="ev-note" role="status">{note}</p>}
    </>,
  );
}
