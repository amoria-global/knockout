'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import type { CardPage, Photographer, PhotographerCard, PhotographerFilterOptions } from '@/lib/APIs/public/get-photographers/route';
import { THEME_SCRIPT, useThemedPage } from '@/lib/theme/theme';
import { displayName } from '@/lib/utils/publicName';
import Dialog from '../../components/Dialog';
import Navbar from '../../components/navbar';
import { niceName } from '../../explore/exploreTitles';
import Icon from '../../explore/Icon';
import { useCalm } from '../../landing/hooks';
import Notes from '../../landing/Notes';
import Title from '../../landing/Title';
import Card, { type CardPerson } from './Card';
import { usePeopleCopy } from './copy';
import Lineup from './Lineup';
import Parade from './Parade';
import type { Person } from './roster';
import Sentence, { dayName } from './Sentence';
import { BUDGETS, FREELY, NOTHING, useDirectory, type Ask, type Budget, type Order } from './useDirectory';
import { useLively } from './useLively';
import '../../components/sizes.css';
import '../../styles/base.css';
import './directory.css';

const Footer = dynamic(() => import('../../components/footer'));
const Booking = dynamic(() => import('../../booking/Booking'), { ssr: false });
const Offer = dynamic(() => import('../../booking/Offer'), { ssr: false });
const DirectBookingMapView = dynamic(() => import('../../components/DirectBookingMapView'), { ssr: false });

/** At events, in a studio, or both, by the packages they offer. */
const atOf = (p: Photographer): CardPerson['at'] => { const s = (p.packages ?? []).map((x) => x.serviceType === 'STUDIO'); return s.includes(true) ? (s.includes(false) ? 'both' : 'studio') : s.length ? 'events' : undefined; };
const real = (u?: string | null) => (u && !u.includes('/null') ? u : null);
/** The invitation to post an event stands among the people, after this many. */
const INVITE_AFTER = 6;

export default function Directory({ all, day, initial, facts, people, slugs }: { /** Everybody, in the order of the day. */ all: PhotographerCard[]; day: number; initial: CardPage | null; facts: PhotographerFilterOptions | null; people: Person[]; slugs: Record<string, string> }) {
  useThemedPage();
  const { c, locale } = usePeopleCopy();
  const d = useDirectory(all, day, initial, facts), { ask } = d;
  const [mine, setMine] = useState(false), [filters, setFilters] = useState<Ask | null>(null), [finding, setFinding] = useState(false);
  const [booking, setBooking] = useState<{ id?: string; name?: string; face?: string | null } | null>(null), [post, setPost] = useState<'select' | 'session' | null>(null);
  const calm = useCalm(), [still, setStill] = useState(false), grid = useRef<HTMLDivElement>(null), end = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLElement>(null), field = useRef<HTMLInputElement>(null);
  const href = (id: string) => (slugs[id] ? `/photographers/${slugs[id]}` : `/user/photographers/view-profile?id=${encodeURIComponent(id)}`);
  const total = d.options?.total ?? initial?.totalElements ?? 0;

  // ?post=1 opens the event form, ?mode=select the choice between the two ways to book. Links in emails and in the app lead here.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get('post') === '1') setPost('session'); else if (q.get('mode') === 'select') setPost('select');
  }, []);
  useEffect(() => { if (finding) field.current?.focus(); }, [finding]);

  const cardOf = (p: Photographer): CardPerson => {
    const face = real(p.profilePicture) ?? real(p.coverPicture);
    return {
      id: p.id, name: niceName(displayName(p)), face, city: p.city ?? '', kinds: (p.specialties ?? []).map((s) => (typeof s === 'string' ? s : s.name)), href: href(p.id),
      work: [...new Set([p.coverPicture, ...(p.projects ?? []).map((x) => x.projectImage)].map(real).filter((u): u is string => !!u && u !== face))].slice(0, 4),
      at: atOf(p), booked: p.currentStatus === 'booked' && !ask.on, verified: p.isVerified === true, jobs: p.completedEvents, rating: p.rating, reviews: p.reviewCount,
    };
  };
  const cards = useMemo<CardPerson[]>(() => (mine ? d.kept.map((k) => ({ ...k, work: [] })) : d.people.map(cardOf)), [mine, d.kept, d.people, ask.on, slugs]); // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (p: Partial<Ask>) => { setMine(false); d.change(p); };
  const toList = () => list.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const rated = !!d.options?.averageRating;
  const orders = (Object.keys(c.orders) as Order[]).filter((o) => o !== 'top_rated' || rated || ask.sort === o);
  const map = ask.view === 'map' && !mine;
  const passing = useMemo(() => all.map((p) => ({ id: p.id, name: niceName(p.name), face: real(p.avatar), city: p.city ?? '', href: href(p.id) })), [all, slugs]); // eslint-disable-line react-hooks/exhaustive-deps
  useLively(grid, !still && !calm && !map, cards.length);
  // The list grows as somebody reads on. Only after many people does a button ask, so that the end of the page can be reached.
  const freely = !mine && !map && d.left > 0 && d.people.length < FREELY;
  useEffect(() => {
    const el = end.current;
    if (!el || !freely) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) d.next(); }, { rootMargin: '500px' });
    io.observe(el);
    return () => io.disconnect();
  }, [freely, d.people.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const invite = (
    <aside key="invite" className="pi">
      <img src="/photographers/host.webp" alt="" width={1000} height={1000} loading="lazy" />
      <div><Title as="h3" text={c.post} /><p>{c.postLine}</p><button type="button" className="ln-btn ln-btn-2 ln-btn-white" onClick={() => setPost('session')}>{c.postGo}</button></div>
    </aside>
  );

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Navbar themed />
      <main className="ln pp" data-no-translate="">
        <section className="ph" aria-labelledby="pp-title">
          <div className="ln-in ph-top"><Title as="h1" id="pp-title" text={c.title} />{total > 0 && <p>{c.line(total)}</p>}</div>
          {people.length > 3 && <Lineup people={people} href={href} c={c} />}
          <div className="ln-in">
            <div className="ph-ask">
              <Sentence category={ask.category} city={ask.city} on={ask.on} kinds={d.options?.categories ?? []} cities={d.options?.locations ?? []} locale={locale} c={c} onChange={choose} />
              <button type="button" className="ln-btn ln-btn-pink" onClick={() => { setMine(false); toList(); }}>{d.busy && !d.people.length ? c.looking : d.total ? c.show(d.total) : c.nobody}</button>
            </div>
          </div>
        </section>

        {passing.length > 12 && (
          <section className="pq" aria-labelledby="pp-all">
            <div className="ln-in pq-top"><Title id="pp-all" text={c.all(passing.length)} /><p>{c.allLine}</p></div>
            <Parade people={passing} still={still} c={c} />
          </section>
        )}

        <section ref={list} className="pg" aria-labelledby="pp-list">
          <div className="pb">
            <div className="pp-wide pb-in">
              <h2 id="pp-list" role="status">{mine ? c.saved : d.busy && !d.people.length ? c.looking : c.found(d.total)}</h2>
              <div className="pb-acts">
                <div className="pb-find" data-open={finding || !!d.typed || undefined} role="search">
                  <button type="button" aria-label={c.search} onClick={() => setFinding(true)}><Icon name="search" /></button>
                  <input ref={field} type="search" value={d.typed} onChange={(e) => { setMine(false); d.setTyped(e.target.value); }} onBlur={() => setFinding(false)} placeholder={c.search} aria-label={c.search} enterKeyHint="search" autoComplete="off" spellCheck={false} />
                  {d.typed && <button type="button" aria-label={c.wipe} onClick={() => { d.setTyped(''); field.current?.focus(); }}><Icon name="close" size={14} /></button>}
                </div>
                <button type="button" aria-haspopup="dialog" aria-label={c.filters} onClick={() => setFilters(ask)}><Icon name="filters" /><span>{c.filters}</span>{(ask.budget !== 'all' || !!ask.rating || ask.sort !== 'turn') && <i />}</button>
                <button type="button" aria-pressed={mine} aria-label={`${c.saved} ${d.kept.length || ''}`.trim()} onClick={() => setMine(!mine)}><Icon name="heart" solid={mine} /><span>{c.saved}{d.kept.length > 0 && ` ${d.kept.length}`}</span></button>
                {!calm && <button type="button" aria-label={still ? c.move : c.rest} title={still ? c.move : c.rest} onClick={() => setStill(!still)}><Icon name={still ? 'play' : 'pause'} size={17} solid={still} /></button>}
                <div className="pb-view" role="group">{(['grid', 'map'] as const).map((v) => <button key={v} type="button" aria-pressed={!mine && ask.view === v} onClick={() => choose({ view: v })}>{c[v]}</button>)}</div>
              </div>
            </div>
          </div>

          <div className="pp-wide">
            {!mine && d.count > 0 && (
              <div className="ln-chips pg-on">
                {ask.category && <button type="button" className="ln-chip" aria-pressed onClick={() => choose({ category: '' })}>{c.kindName(d.options?.categories.find((k) => k.toLowerCase() === ask.category) ?? ask.category)} <Icon name="close" size={12} /></button>}
                {ask.city && <button type="button" className="ln-chip" aria-pressed onClick={() => choose({ city: '' })}>{ask.city} <Icon name="close" size={12} /></button>}
                {ask.on && <button type="button" className="ln-chip" aria-pressed onClick={() => choose({ on: '' })}>{dayName(ask.on, locale)} <Icon name="close" size={12} /></button>}
                {ask.budget !== 'all' && <button type="button" className="ln-chip" aria-pressed onClick={() => choose({ budget: 'all' })}>{c.budgets[ask.budget]} <Icon name="close" size={12} /></button>}
                {ask.rating && <button type="button" className="ln-chip" aria-pressed onClick={() => choose({ rating: '' })}>{c.ratings(ask.rating)} <Icon name="close" size={12} /></button>}
                {ask.q && <button type="button" className="ln-chip" aria-pressed onClick={() => d.setTyped('')}>“{ask.q}” <Icon name="close" size={12} /></button>}
                <button type="button" className="ln-text" onClick={d.clear}>{c.clear}</button>
              </div>
            )}

            {map ? (
              <div className="pm-map"><DirectBookingMapView key={`${ask.category}|${ask.q}|${ask.on}`} initialSpecialty={ask.category || 'all'} initialSearch={ask.q} initialDate={ask.on} words={c.mapWords} onBookPhotographer={(id) => { const p = all.find((x) => x.id === id); setBooking({ id, name: p?.name, face: p?.avatar }); }} /></div>
            ) : d.failed && !mine ? (
              <div className="pg-none" role="alert"><h3>{c.broken}</h3><p>{c.brokenLine}</p><button type="button" className="ln-btn ln-btn-pink" onClick={d.again}>{c.retry}</button></div>
            ) : !cards.length && (mine || !d.busy) ? (
              <div className="pg-none"><h3>{mine ? c.noneSaved : c.none}</h3><p>{mine ? c.noneSavedLine : c.noneLine}</p>
                <div className="ln-acts">{mine ? <button type="button" className="ln-btn ln-btn-navy" onClick={() => setMine(false)}>{c.show(d.total || total)}</button> : <><button type="button" className="ln-btn ln-btn-navy" onClick={d.clear}>{c.clear}</button><button type="button" className="ln-btn ln-btn-2 ln-btn-line" onClick={() => setPost('session')}>{c.postGo}</button></>}</div></div>
            ) : (
              <>
                <div ref={grid} className="pg-grid" data-busy={d.busy || undefined} aria-busy={d.busy}>
                  {!cards.length && Array.from({ length: 8 }, (_, i) => <div key={i} className="pc-wait" aria-hidden="true" />)}
                  {cards.flatMap((p, i) => {
                    const card = <Card key={p.id} p={p} c={c} eager={i < 4} kept={d.kept.some((k) => k.id === p.id)} free={!mine && ask.on ? c.free(dayName(ask.on, locale)) : undefined}
                      onKeep={() => d.keep({ id: p.id, name: p.name, face: p.face, city: p.city, kinds: p.kinds, href: p.href })} onBook={() => setBooking({ id: p.id, name: p.name, face: p.face })} />;
                    return !mine && (i === INVITE_AFTER - 1 || (i === cards.length - 1 && cards.length < INVITE_AFTER)) ? [card, invite] : [card];
                  })}
                </div>
                <div ref={end} />
                {!mine && d.left > 0 && !freely && <p className="pg-more"><button type="button" className="ln-btn ln-btn-line" onClick={d.next}>{c.more(d.left)}</button></p>}
              </>
            )}
          </div>
        </section>

        <section className="pn ln-dots" aria-labelledby="pp-how"><div className="ln-in"><Title id="pp-how" text={c.how} /><Notes list={c.notes} to={['', '', '/#pay']} /><p className="ln-after"><button type="button" className="ln-btn ln-btn-pink" onClick={() => setBooking({})}>{c.start}</button><button type="button" className="ln-text" onClick={() => setPost('session')}>{c.postGo}</button></p></div></section>

        {filters && (
          <Dialog labelledBy="pp-f" onClose={() => setFilters(null)} closeLabel={c.close} side>
            <form className="pf" onSubmit={(e) => { e.preventDefault(); choose({ budget: filters.budget, rating: filters.rating, sort: filters.sort }); setFilters(null); toList(); }}>
              <h2 id="pp-f">{c.filters}</h2>
              <fieldset><legend>{c.budget}</legend>{(['all', ...Object.keys(BUDGETS)] as Budget[]).map((b) => <label key={b}><input type="radio" name="budget" checked={filters.budget === b} onChange={() => setFilters({ ...filters, budget: b })} />{c.budgets[b]}</label>)}</fieldset>
              {rated && <fieldset><legend>{c.rating}</legend>{['', '5', '4', '3'].map((n) => <label key={n}><input type="radio" name="rating" checked={filters.rating === n} onChange={() => setFilters({ ...filters, rating: n })} />{c.ratings(n)}</label>)}</fieldset>}
              <fieldset><legend>{c.order}</legend>{orders.map((o) => <label key={o}><input type="radio" name="sort" checked={filters.sort === o} onChange={() => setFilters({ ...filters, sort: o })} />{c.orders[o]}</label>)}</fieldset>
              <div className="dg-acts"><button type="button" className="ln-text" onClick={() => setFilters({ ...filters, budget: NOTHING.budget, rating: NOTHING.rating, sort: NOTHING.sort })}>{c.clear}</button><button type="submit" className="ln-btn ln-btn-pink">{c.apply}</button></div>
            </form>
          </Dialog>
        )}
      </main>
      <Footer />
      {booking && <Booking isOpen onClose={() => setBooking(null)} preselectedPhotographerId={booking.id} known={booking.name ? { name: booking.name, face: booking.face } : undefined} />}
      {post && <Offer isOpen initialStep={post} onClose={() => setPost(null)} onChooseBrowse={() => { setPost(null); setBooking({}); }} />}
    </>
  );
}
