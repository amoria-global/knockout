'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { radioProps } from '@/lib/a11y/radio';
import type { PublicPackage } from '@/lib/APIs/packages/get-packages/route';
import { displayName } from '@/lib/utils/publicName';
import type { CurrencyCode } from '../components/PaymentCurrencyPreview';
import DayPick, { Calendar, TimePick } from '../components/DayPick';
import { WISH_INVITES_FIELD_ID } from '@/lib/wishes/wishInvites';
import { niceName } from '../explore/exploreTitles';
import { metalOf } from '../styles/metal';
import Icon from '../explore/Icon';
import { cutTo, faceOf, groundOf, sized } from '../user/photographers/crop';
import { inPen } from '../user/photographers/roster';
import { SIGN_FIRST, useBookCopy, type BookCopy } from './copy';
import { useContractFirst } from '@/lib/APIs/public/platform/contractFirst';
import { calendarFile, freeDays } from './days';
import Window, { Ask, Choices, Count, dashboardOf, Part, Place, SignIn, useNight } from './parts';
import { findDateConflict, useBooking, type BookingLogic } from './useBooking';
import '../components/sizes.css';
import '../styles/base.css';
import '../styles/metal.css';
import './booking.css';

const XentriPayModal = dynamic(() => import('../components/XentriPayModal'), { ssr: false });
const SEE_IN: CurrencyCode[] = ['RWF', 'USD', 'EUR', 'KES', 'UGX', 'TZS'];
/** Money the same way everywhere: the currency first, cents only where they exist. */
export const price = (n: number, cur?: string | null) => `${(cur || 'RWF').toUpperCase()} ${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

const OFTEN = ['Wedding', 'Birthday', 'Graduation', 'Baby Shower', 'Anniversary', 'Conference', 'Concert'];
const rank = (kind: string) => { const i = OFTEN.indexOf(kind); return i < 0 ? OFTEN.length : i; };

/** What is in a package, as far as somebody has to know to choose. */
function Package({ p, on, first, s, c }: { p: PublicPackage; on: boolean; first: boolean; s: BookingLogic; c: BookCopy }) {
  const parts = [...(p.features ?? [])].sort((a, b) => a.displayOrder - b.displayOrder), facts = [c.hours(p.durationHours), p.includedPhotos ? c.photos(p.includedPhotos) : '', p.includedVideos ? c.videos(p.includedVideos) : '', p.deliveryDays ? c.ready(p.deliveryDays) : ''].filter(Boolean);
  const extras = [{ each: p.extraPhotoPrice, label: c.extraPhotos, n: s.extraPhotos, set: s.setExtraPhotos }, { each: p.extraVideoPrice, label: c.extraVideos, n: s.extraVideos, set: s.setExtraVideos }].filter((x) => x.each);
  return (
    <div className="bk-pack" data-on={on || undefined} data-metal={metalOf(p.packageName)}>
      <div className="bk-pack-in" {...radioProps({ checked: on, onSelect: () => s.handleSelectPackage(p.id), first })}>
        <p className="bk-pack-top"><b>{p.packageName}</b>{p.hasLiveStream && <i>{c.live}</i>}<strong>{price(p.price, p.currencyAbbreviation)}</strong></p>
        <p>{facts.join(' · ')}</p>
        {parts.length > 0 && <ul>{(on ? parts : parts.slice(0, 4)).map((f, i) => <li key={i} data-no={!f.isIncluded || undefined}><Icon name={f.isIncluded ? 'check' : 'close'} size={16} /><span>{!f.isIncluded && <span className="ln-hear">{c.without} </span>}{f.featureName}</span></li>)}{!on && parts.length > 4 && <li>{c.andMore(parts.length - 4)}</li>}</ul>}
      </div>
      {on && extras.length > 0 && <div className="bk-extras">{extras.map((x) => <div key={x.label}><span><b>{x.label}</b><small>{c.each(price(x.each!, p.currencyAbbreviation))}</small></span><Count label={x.label} value={x.n} onChange={x.set} c={c} /></div>)}</div>}
    </div>
  );
}

/** None of the packages fits: say what you need and what you can pay, and the talk goes on in the inbox. */
function Own({ s, c }: { s: BookingLogic; c: BookCopy }) {
  const cur = s.packages[0]?.currencyAbbreviation || 'RWF';
  return (
    <section className="bk-own" data-open={s.customOpen || undefined}>
      <button type="button" className="ck-keep-radius" aria-expanded={s.customOpen} onClick={() => s.setCustomOpen((o) => !o)}><span><b>{c.own}</b>{c.ownLine}</span><Icon name={s.customOpen ? 'close' : 'plus'} size={20} /></button>
      {s.customOpen && (
        <form onSubmit={(e) => { e.preventDefault(); s.handleCustomPackageSubmit(); }}>
          <Ask label={c.ownBudget(cur)}><input type="text" inputMode="numeric" value={s.customPrice ? s.customPrice.toLocaleString('en-US') : ''} placeholder="250,000" onChange={(e) => s.setCustomPrice(parseInt(e.target.value.replace(/\D/g, ''), 10) || 0)} /></Ask>
          <div className="bk-extras"><div><b>{c.photosWord}</b><Count label={c.photosWord} value={s.customPhotos} onChange={s.setCustomPhotos} step={10} c={c} /></div><div><b>{c.videosWord}</b><Count label={c.videosWord} value={s.customVideos} onChange={s.setCustomVideos} c={c} /></div></div>
          <Ask label={c.ownNotes}><textarea rows={3} value={s.customNotes} onChange={(e) => s.setCustomNotes(e.target.value)} placeholder={c.ownHint} /></Ask>
          <button type="submit" className="ln-btn ln-btn-navy" disabled={s.customSubmitting}>{s.customSubmitting ? c.sending : c.ownGo}</button>
          <p className="ln-fine">{s.isAuthenticated ? c.ownThen : c.ownSign}</p>
        </form>
      )}
    </section>
  );
}

/**
 * Booking a photographer directly: the day, the package, how to pay, the event. The photographer stands beside it all the way, and what has
 * been chosen is written next to them. The rules are in useBooking.ts.
 */
export default function Booking({ isOpen, onClose, preselectedPhotographerId, preselectedPackageId, day, known }: { isOpen: boolean; onClose: () => void; preselectedPhotographerId?: string; preselectedPackageId?: string; /** A day somebody has picked already. */ day?: string; /** What the page that opens the window already shows of the photographer, so that nobody waits for it again. */ known?: { name: string; face?: string | null; /** The page shows this very file, so the browser has it already. */ here?: boolean } }) {
  const { c: usual, locale } = useBookCopy(), night = useNight(), s = useBooking({ isOpen, onClose, preselectedPhotographerId, preselectedPackageId, day }), { state } = s;
  // Once contracts come first, nothing is paid here: the words say so, and the server leaves the payment out by itself.
  const early = useContractFirst(isOpen), signFirst = early || s.payAfterContract, first_ = SIGN_FIRST[locale as keyof typeof SIGN_FIRST] ?? SIGN_FIRST.en, c = useMemo(() => (signFirst ? { ...usual, ...first_ } : usual) as typeof usual, [signFirst, usual, first_]);
  const [tag, setTag] = useState('');
  // The plan is first shown in the currency it is paid in.
  const cur = s.packageCurrency;
  const { setDisplayCurrency } = s;
  useEffect(() => { setDisplayCurrency(''); }, [cur, setDisplayCurrency]);
  // What somebody would like to have goes into the message the photographer reads, where it can still be changed.
  const [told, setTold] = useState('');
  const tellWishes = () => {
    const text = s.briefPrefs.length ? c.wouldLike(s.briefPrefs.map((k) => c.wishes[k] ?? k).join(', ')) : '';
    if (!s.evtDescription.trim() || s.evtDescription === told) { s.setEvtDescription(text); setTold(text); }
  };
  const [allKinds, setAllKinds] = useState(false), [open, setOpen] = useState(false), [other, setOther] = useState(false);
  const soon = useMemo(() => freeDays((d) => !!findDateConflict(d, s.selectedPhotoBookedDates)), [s.selectedPhotoBookedDates]);
  // The name that wrote itself follows the day, as long as nobody has changed it.
  const own = useRef(''), theDay = state.quickBrief?.eventDate || s.evtDate, { evtTitle, evtType, setEvtTitle } = s;
  useEffect(() => {
    const now = evtType ? c.autoName(c.say(evtType), c.dayShort(theDay)) : '';
    if (own.current && own.current !== now && evtTitle === own.current && now) setEvtTitle(now);
    if (now && (evtTitle === now || evtTitle === own.current)) own.current = now;
  }, [theDay, evtType, evtTitle, setEvtTitle, c]);
  if (!isOpen) return null;

  // The list brings a small picture of everybody; the profile only the original, which can be several megabytes.
  const listed = s.photographers.find((p) => p.id === state.selectedPhotographerId), first = preselectedPhotographerId && state.selectedPhotographerId === preselectedPhotographerId ? known : undefined;
  const picked = s.selectedPhotographer ?? listed, shown = first?.name || (picked && displayName(picked)) || '', who = shown ? inPen(niceName(shown)) : '', face = first?.face || (listed && s.getProfileImg(listed)) || (picked && s.getProfileImg(picked)) || null, f = faceOf(face), ground = groundOf(face);
  const studio = s.isStudio, date = state.quickBrief?.eventDate || s.evtDate, dated = state.showAvailabilityGate ? s.gateDate : date;
  const place = studio ? c.theirStudio : state.quickBrief?.eventLocation || s.evtLocation || s.briefLocation;
  const preset = !!preselectedPhotographerId;
  const steps = preset ? [c.stDay, c.stPackage, c.stEvent, c.stOverview] : [c.stBrief, c.stWho, c.stPackage, c.stEvent, c.stOverview];
  const step = state.showAvailabilityGate ? 1 : (preset ? [1, 1, 2, 4, 3] : [1, 2, 3, 5, 4])[state.currentSlide];
  const done = state.bookingSuccess, sign = state.showAuthInline && !done;
  const has = (k: 'STUDIO' | 'OUTDOOR') => (s.packages.length ? s.packages : s.selectedPhotographer?.packages ?? []).some((p) => ((p.serviceType ?? 'OUTDOOR') === 'STUDIO') === (k === 'STUDIO'));

  const facts: [string, string][] = [[c.stDay, dated ? c.day(dated) : ''], [c.where, studio || state.quickBrief || state.currentSlide === 4 || state.currentSlide === 3 ? place : ''], [c.stPackage, s.selectedPkg?.packageName ?? ''], [c.total, s.selectedPkg ? price(s.effectiveTotal, cur) : '']];
  const side = (
    <div className="bk-who" data-empty={!who || undefined} style={ground ? { background: ground } : undefined}>
      {face ? <img key={face} src={first?.here ? face : sized(face, 640)} alt="" onError={(e) => { const i = e.currentTarget; if (i.src === face) i.style.visibility = 'hidden'; else i.src = face; }} data-logo={ground ? '' : undefined} style={f ? cutTo(f, 0.62, 0.23, 0.3) : undefined} /> : <img src="/booking/wedding.webp" alt="" />}
      <div>{who ? <p className="bk-pen">{who}</p> : <p className="bk-big">{c.sideBrief}</p>}<dl>{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd key={v}>{v}</dd></div>)}</dl></div>
    </div>
  );
  const band = who ? <>{face && <img src={first?.here ? face : sized(face, 128)} alt="" />}<span><b>{who}</b>{[dated && c.dayShort(dated), s.selectedPkg && price(s.effectiveTotal, cur)].filter(Boolean).join(' · ')}</span></> : <span><b>{c.book}</b></span>;
  const back = done ? undefined : sign ? () => s.dispatch({ type: 'SHOW_AUTH', value: false })
    : state.showAvailabilityGate ? (state.currentSlide > 2 ? () => s.dispatch({ type: 'CONFIRM_AVAILABILITY' }) : undefined)
      : state.currentSlide === 2 && preset ? () => reDay()
        : state.currentSlide > 0 ? () => s.dispatch({ type: 'SET_SLIDE', slide: { 1: 0, 2: 1, 3: 4, 4: 2 }[state.currentSlide]! }) : undefined;
  const reDay = () => { if (state.selectedPhotographerId) s.dispatch({ type: 'SHOW_AVAILABILITY_GATE', id: state.selectedPhotographerId }); }, to = (slide: number) => () => s.dispatch({ type: 'SET_SLIDE', slide });
  const goTo = (n: number) => { if (preset && n === 1) { reDay(); return; } if (state.showAvailabilityGate) s.dispatch({ type: 'CONFIRM_AVAILABILITY' }); to((preset ? [0, 0, 2, 4] : [0, 0, 1, 2, 4])[n])(); };
  const window_ = { label: c.book, side, band, c, onClose: s.handleClose, busy: state.isSubmitting || s.isRevoking, hidden: s.showPaymentModal, error: s.activeGlobalError, onErrorSeen: s.clearActiveGlobalError, back, onStep: goTo };
  const kinds = <Choices name={c.kind} value={state.serviceType} onPick={(v) => s.dispatch({ type: 'SET_SERVICE_TYPE', value: v })} options={[{ value: 'OUTDOOR', label: c.atEvent, note: c.atEventLine, sign: 'pin' }, { value: 'STUDIO', label: c.inStudio, note: c.inStudioLine, sign: 'home' }]} />;

  let view;
  if (done) {
    const paid = !!s.paymentDeclarationId, events = dashboardOf(s.user?.customerType);
    view = (
      <Window {...window_} turn="done" title={paid ? c.doneTitle : c.savedTitle} line={paid ? c.doneLine(who) : c.savedLine}
        foot={<><button type="button" className="ln-text" onClick={() => { window.location.href = events; }}>{c.allEvents}</button><button type="button" className="ln-btn ln-btn-pink" onClick={() => { window.location.href = state.createdEventId ? `${events}/${encodeURIComponent(state.createdEventId)}${paid || signFirst ? '' : '?pay=1'}` : events; }}>{c.follow}</button></>}>
        <ol className="bk-next">{(paid ? c.afterPaid : c.afterSaved).map((x) => <li key={x}>{x}</li>)}</ol>
        {state.eventDetails && date && <a className="ln-btn ln-btn-line bk-cal" download="connekyt.ics" href={`data:text/calendar;charset=utf-8,${encodeURIComponent(calendarFile({ title: s.evtTitle, day: date, start: s.evtStartTime, end: s.evtEndTime, place: [s.evtVenueName, place].filter(Boolean).join(', '), words: who }))}`}>{c.calendar}</a>}
      </Window>
    );
  } else if (state.showAvailabilityGate) {
    view = (
      <Window {...window_} turn="day" step={step} steps={steps} title={c.whichDay(who)} line={c.whichDayLine} error={s.gateDateIsPast ? c.past : s.gateDateConflict ? c.takenLong : window_.error} onErrorSeen={s.gateDateIsPast || s.gateDateConflict ? undefined : s.clearActiveGlobalError}
        foot={<><p>{s.gateCanProceed && <b>{c.day(s.gateDate)}</b>}</p><button type="button" className="ln-btn ln-btn-pink" disabled={!s.gateCanProceed} onClick={s.confirmAvailability}>{s.gateCanProceed ? c.takeDay : c.pickDay}</button></>}>
        {s.wasKept && <p className="bk-kept">{c.keptLine} <button type="button" className="ln-text" onClick={s.startAgain}>{c.startAgain}</button></p>}
        {has('STUDIO') && has('OUTDOOR') && kinds}
        {soon.length > 0 && <Part label={c.saturdays}><div className="ln-chips">{soon.map((d) => <button key={d} type="button" className="ln-chip" aria-pressed={s.gateDate === d} onClick={() => { const [y, m] = d.split('-').map(Number); s.setGateDate(d); s.setGateCalendarMonth({ year: y, month: m - 1 }); }}>{c.dayShort(d)}</button>)}</div></Part>}
        <div className="bk-month"><Calendar value={s.gateDate} shown={s.gateCalendarMonth} setShown={s.setGateCalendarMonth} onPick={s.setGateDate} taken={(d) => !!findDateConflict(d, s.selectedPhotoBookedDates)} takenWord={c.taken} /></div>
      </Window>
    );
  } else if (sign) {
    view = <Window {...window_} turn={s.authStep} title={s.authStep === 'otp' ? c.codeTitle : s.authStep === 'signup' ? c.signUpTitle : c.logInTitle} line={s.authStep === 'otp' ? undefined : c.signWhy}><SignIn s={s} c={c} /></Window>;
  } else if (state.currentSlide === 0) {
    view = (
      <Window {...window_} turn="brief" step={step} steps={steps} title={studio ? c.briefStudio : c.brief} line={c.briefLine} foot={<><p /><button type="button" className="ln-btn ln-btn-pink" onClick={() => { tellWishes(); s.handleBriefNext(); }}>{c.find}</button></>}>
        {kinds}
        <div className="bk-two">
          <Ask label={c.when}><DayPick value={s.briefDate} onChange={s.setBriefDate} /></Ask>
          {studio ? <p className="bk-tip">{c.studioTip}</p> : <Ask label={c.where}><Place value={s.briefLocation} onChange={s.setBriefLocation} onPick={(p) => s.setBriefLocation(`${p.title}${p.subtitle ? `, ${p.subtitle}` : ''}`)} found={s.briefLocSuggestions} looking={s.loadingBriefLocGoogle} open={s.briefLocFocused} setOpen={s.setBriefLocFocused} placeholder={c.placeHint} c={c} /></Ask>}
        </div>
        <Part label={c.upTo} note={c.upToLine}>
          <div className="bk-money"><select data-money="" aria-label={c.currency} value={s.briefCurrency} onChange={(e) => s.setBriefCurrency(e.target.value)}>{(s.currencies.length ? s.currencies.map((x) => x.code || x.symbol || '').filter(Boolean) : ['RWF']).map((x) => <option key={x} value={x}>{x}</option>)}</select><input type="text" inputMode="numeric" aria-label={c.upTo} value={s.briefBudgetMax ? s.briefBudgetMax.toLocaleString('en-US') : ''} placeholder={c.noLimit} onChange={(e) => s.setBriefBudgetMax(parseInt(e.target.value.replace(/\D/g, ''), 10) || 0)} /></div>
        </Part>
        <Part label={c.matters}><div className="ln-chips">{Object.entries(c.wishes).map(([k, label]) => <button key={k} type="button" className="ln-chip" aria-pressed={s.briefPrefs.includes(k)} onClick={() => s.setBriefPrefs((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]))}>{label}</button>)}</div></Part>
      </Window>
    );
  } else if (state.currentSlide === 1) {
    const list = s.filteredPhotographers;
    view = (
      <Window {...window_} turn="who" step={step} steps={steps} title={s.photographersLoading ? c.looking : s.peopleLost ? c.lost : list.length ? c.free : c.nobody} line={s.photographersLoading ? undefined : s.peopleLost ? c.lostLine : list.length ? c.freeLine(c.day(date)) : c.nobodyLine}>
        {s.photographersLoading ? <div className="bk-people" aria-busy="true">{Array.from({ length: 4 }, (_, i) => <i key={i} className="bk-wait" />)}</div>
          : s.peopleLost ? <button type="button" className="ln-btn ln-btn-navy" onClick={s.handleBriefNext}>{c.again}</button> : !list.length ? <button type="button" className="ln-btn ln-btn-navy" onClick={() => s.dispatch({ type: 'SET_SLIDE', slide: 0 })}>{c.changeBrief}</button> : (
            <ul className="bk-people">
              {list.map((p) => {
                const img = s.getProfileImg(p), at = faceOf(img), packs = (p.packages ?? []).filter((k) => (studio ? k.serviceType === 'STUDIO' : (k.serviceType ?? 'OUTDOOR') !== 'STUDIO') && k.price > 0), low = packs.length ? packs.reduce((a, b) => (b.price < a.price ? b : a)) : null, name = inPen(niceName(displayName(p)));
                return (
                  <li key={p.id}>
                    <button type="button" className="ck-keep-radius" onClick={() => s.dispatch({ type: 'SET_SELECTED_PHOTOGRAPHER', id: p.id })}><span className="bk-face" style={{ background: groundOf(img) ?? undefined }}>{img && <img src={sized(img, 256)} alt="" data-logo={groundOf(img) ? '' : undefined} style={at ? cutTo(at, 1, 0.34, 0.42) : undefined} loading="lazy" />}</span><span><b>{name}</b>{p.city}{low && <small>{c.from(price(low.price, low.currencyAbbreviation))}</small>}</span></button>
                    <a className="ln-text" href={`/user/photographers/view-profile?id=${encodeURIComponent(p.id)}`} target="_blank" rel="noopener" aria-label={`${c.profile}: ${name}`}>{c.profile}</a>
                  </li>
                );
              })}
            </ul>
          )}
      </Window>
    );
  } else if (state.currentSlide === 2) {
    const any = s.sortedPackages.length > 0;
    view = (
      <Window {...window_} turn="package" step={step} steps={steps} title={c.whichPackage} line={any ? c.whichPackageLine : undefined}
        foot={any ? <><p>{s.selectedPkg ? <><small>{c.total}</small><b>{price(s.effectiveTotal, cur)}</b></> : null}</p><button type="button" className="ln-btn ln-btn-pink" disabled={!s.selectedPkg} onClick={s.handlePackageContinue}>{s.selectedPkg ? c.takePackage : c.pickPackage}</button></> : undefined}>
        {s.packagesLoading ? <><i className="bk-wait" /><i className="bk-wait" /></> : s.packagesLost ? <div className="bk-tip" role="alert"><p><b>{c.lost}</b> {c.lostLine}</p><button type="button" className="ln-text" onClick={s.tryAgain}>{c.again}</button></div> : (
          <>
            {any ? <div role="radiogroup" aria-label={c.whichPackage} className="bk-packs">{s.sortedPackages.map((p, i) => <Package key={p.id} p={p} on={p.id === state.selectedPackageId} first={i === 0 && !s.selectedPkg} s={s} c={c} />)}</div> : <p className="bk-tip">{studio ? c.noStudio : c.noPackages}</p>}
            <Own s={s} c={c} />
          </>
        )}
      </Window>
    );
  } else if (state.currentSlide === 3) {
    const plan = s.computeMilestones(s.milestoneOption).milestones, seen = s.displayCurrency || cur, money = (n: number) => (seen === cur ? price(n, cur) : s.fmtLive(n));
    const rows: [string, string, string, () => void][] = [
      [c.stDay, c.day(date), c.clock(s.evtStartTime, s.evtEndTime), reDay], [c.where, place, s.evtVenueName, to(4)],
      [c.theEvent, s.evtTitle, [s.evtType && c.say(s.evtType), s.evtGuests && `${s.evtGuests} ${c.guests.toLowerCase()}`].filter(Boolean).join(' · '), to(4)], [c.stPackage, s.selectedPkg?.packageName ?? '', [price(s.effectiveTotal, cur), c.extrasOf(s.extraPhotos, s.extraVideos)].filter(Boolean).join(' · '), to(2)],
    ];
    view = (
      <Window {...window_} turn="check" step={step} steps={steps} title={c.review} line={c.reviewLine}
        foot={<><p><small>{signFirst ? first_.today : c.now}</small><b>{signFirst ? first_.nothing : price(plan[0].amount, cur)}</b></p><button type="button" className="ln-btn ln-btn-pink" disabled={state.isSubmitting || !s.selectedPkg} onClick={s.handleCompleteBooking}>{state.isSubmitting ? c.booking : c.payNow(price(plan[0].amount, cur))}</button></>}>
        <ul className="bk-sum">{rows.filter(([, v]) => v).map(([k, v, more, go]) => <li key={k}><i>{k}</i><p><b>{v}</b>{more && <span>{more}</span>}</p><button type="button" className="ln-text" onClick={go} disabled={state.isSubmitting} aria-label={`${c.change}: ${k}`}>{c.change}</button></li>)}</ul>
        <Part label={c.howPay}><Choices name={c.howPay} value={s.milestoneOption} onPick={s.setMilestoneOption} options={(['half', 'seventy', 'full'] as const).map((k) => ({ value: k, label: c.plans[k], note: c.planLines[k] }))} /></Part>
        <div className="bk-plan" style={{ '--now': `${plan[0].percentage}%` } as React.CSSProperties}>
          <i aria-hidden="true" />
          <p><span>{c.now}</span><b>{money(plan[0].amount)}</b></p>{plan[1] && <p><span>{c.later}</span><b>{money(plan[1].amount)}</b></p>}
        </div>
        <label className="bk-type">{c.seeIn}<select data-money="" value={seen} onChange={(x) => s.setDisplayCurrency(x.target.value as CurrencyCode)}>{[...new Set([cur, ...SEE_IN])].map((x) => <option key={x} value={x}>{x}</option>)}</select></label>
        {seen !== cur && <p className="ln-fine">{c.seeOnly(cur)}</p>}
        <p className="bk-tip"><b>{c.safe}</b> {c.safeLine}</p>
      </Window>
    );
  } else {
    const auto = (kind: string) => c.autoName(c.say(kind), c.dayShort(date)), clock = Object.keys(c.times), odd = other || (!!s.evtStartTime && !clock.includes(s.evtStartTime));
    const setPlace = (v: string) => (state.quickBrief ? s.dispatch({ type: 'SET_PLACE', value: v }) : s.setEvtLocation(v));
    // The ones people book most come first; the others are one tap away, and a chosen one is always in sight.
    const kindsNow = allKinds ? s.eventTypes : [...s.eventTypes].sort((x, y) => rank(x.name) - rank(y.name)).filter((t, i) => i < 7 || t.name === s.evtType);
    const pickKind = (kind: string) => { const own = s.evtTitle.trim() && !s.eventTypes.some((t) => auto(t.name) === s.evtTitle.trim()); s.setEvtType(kind); if (!own) s.setEvtTitle(kind ? auto(kind) : ''); };
    view = (
      <Window {...window_} turn="event" step={step} steps={steps} title={c.tellEvent} line={c.tellEventLine(who)}
        foot={<><p>{s.selectedPkg && <><small>{c.total}</small><b>{price(s.effectiveTotal, cur)}</b></>}</p><button type="button" className="ln-btn ln-btn-pink" onClick={s.handleEventNext}>{c.toCheck}</button></>}>
        {s.eventTypes.length > 0 && <div className="ln-chips" role="group" aria-label={c.evKind}>{kindsNow.map((t) => <button key={t.id} type="button" className="ln-chip" aria-pressed={s.evtType === t.name} onClick={() => pickKind(s.evtType === t.name ? '' : t.name)}>{c.say(t.name)}</button>)}{kindsNow.length < s.eventTypes.length && <button type="button" className="ln-chip" onClick={() => setAllKinds(true)}>{c.moreKinds}</button>}</div>}
        <Ask label={c.evName} bad={s.evtMissing === 'title'}><input type="text" data-cap="sentence" value={s.evtTitle} onChange={(e) => s.setEvtTitle(e.target.value)} placeholder={c.evNameHint} /></Ask>
        <section className="bk-part" data-bad={s.evtMissing === 'start' || undefined}><h3 id="bk-start">{c.starts}</h3><div className="ln-chips" role="group" aria-labelledby="bk-start">{clock.map((t) => <button key={t} type="button" className="ln-chip bk-time" aria-pressed={!odd && s.evtStartTime === t} onClick={() => { setOther(false); s.setEvtStartTime(t); }}>{c.times[t]} <small>{t}</small></button>)}<button type="button" className="ln-chip" aria-pressed={odd} onClick={() => setOther(true)}>{c.otherTime}</button></div>{odd && <Ask label={<span className="ln-hear">{c.starts}</span>}><TimePick value={s.evtStartTime} onChange={s.setEvtStartTime} /></Ask>}</section>
        {!studio && <Ask label={c.where} bad={s.evtMissing === 'place'}><Place value={state.quickBrief ? state.quickBrief.eventLocation : s.evtLocation} onChange={setPlace} onPick={(p) => setPlace(p.fullText)} found={s.venueLocSuggestions} looking={s.loadingVenueLocGoogle} open={s.venueLocFocused} setOpen={s.setVenueLocFocused} placeholder={c.placeHint} c={c} /></Ask>}
        <section className="bk-own" data-open={open || undefined}>
          <button type="button" className="ck-keep-radius" aria-expanded={open} onClick={() => setOpen((o) => !o)}><span><b>{c.tellMore}</b>{c.tellMoreLine}</span><Icon name={open ? 'close' : 'plus'} size={20} /></button>
          {open && <div className="bk-inner"><div className="bk-two"><Ask label={c.ends}><TimePick value={s.evtEndTime} onChange={s.setEvtEndTime} none={c.openEnd} /></Ask><Ask label={c.guests}><input type="text" inputMode="numeric" value={s.evtGuests} onChange={(e) => s.setEvtGuests(parseInt(e.target.value.replace(/\D/g, ''), 10) || '')} placeholder="120" /></Ask></div><Ask label={c.evNotes}><textarea rows={3} value={s.evtDescription} onChange={(e) => s.setEvtDescription(e.target.value)} placeholder={c.evNotesHint} /></Ask></div>}
        </section>
        {s.isCoordinator && (
          <Part label={c.coordinator}>
            <Ask label={c.organizer} bad={s.evtMissing === 'organizer'}><input type="text" value={s.evtOrganizer} onChange={(e) => s.setEvtOrganizer(e.target.value)} /></Ask>
            <Ask label={<>{c.tags} <i>{c.optional}</i></>} note={c.tagsNote}><input type="text" value={tag} onChange={(e) => setTag(e.target.value)} onBlur={() => { const v = tag.trim(); if (v && !s.evtTags.includes(v)) s.setEvtTags((t) => [...t, v]); setTag(''); }} onKeyDown={(e) => { if (e.key !== 'Enter' && e.key !== ',') return; e.preventDefault(); const v = tag.trim(); if (v && !s.evtTags.includes(v)) s.setEvtTags((t) => [...t, v]); setTag(''); }} /></Ask>
            {s.evtTags.length > 0 && <div className="ln-chips">{s.evtTags.map((t) => <button key={t} type="button" className="ln-chip" aria-pressed aria-label={`${c.takeOut} ${t}`} onClick={() => s.setEvtTags((all) => all.filter((x) => x !== t))}>{t} ✕</button>)}</div>}
            <div className="bk-two"><Ask label={<>{c.streamFee} <i>{c.optional}</i></>} note={c.streamFeeNote}><span className="bk-money"><select data-money="" aria-label={c.currency} value={s.evtStreamFeeCurrencyId} onChange={(e) => s.setEvtStreamFeeCurrencyId(e.target.value)}>{s.currencies.map((x) => <option key={x.id} value={x.id} data-code={x.code}>{x.code || x.symbol}</option>)}</select><input type="text" inputMode="numeric" value={s.evtStreamFee} placeholder="0" onChange={(e) => s.setEvtStreamFee(parseInt(e.target.value.replace(/\D/g, ''), 10) || '')} /></span></Ask>
              <Ask label={<>{c.groupOff} <i>{c.optional}</i></>} note={c.groupOffNote}><input type="text" inputMode="numeric" value={s.evtGroupDiscount} placeholder="0" onChange={(e) => { const n = parseInt(e.target.value.replace(/\D/g, ''), 10); s.setEvtGroupDiscount(Number.isNaN(n) ? '' : Math.min(50, n)); }} /></Ask></div>
          </Part>
        )}
        <div id={WISH_INVITES_FIELD_ID} className="bk-part"><h3>{c.invite}</h3><p>{c.inviteLine}</p><Choices name={c.invite} value={s.evtWishInvites === null ? '' : s.evtWishInvites ? 'yes' : 'no'} onPick={(v) => { s.setEvtWishInvites(v === 'yes'); s.setEvtWishInvitesErr(null); }} options={[{ value: 'yes', label: c.yes }, { value: 'no', label: c.no }]} />{s.evtWishInvitesErr && <p className="bk-miss" role="alert">{c.inviteMiss}</p>}</div>
      </Window>
    );
  }

  return (
    <>
      {view}
      {s.showPaymentModal && s.paymentDeclarationId && (
        <div data-no-translate=""><XentriPayModal isOpen onClose={s.handlePaymentClose} onSuccess={s.handlePaymentSuccess} onError={s.handlePaymentError} amount={s.paymentAmountValue} currencyCode={s.paymentCurrencyCode} currencyId={s.paymentCurrencyId}
          paymentType="booking" declarationId={s.paymentDeclarationId} eventId={s.paymentEventId || undefined} darkMode={night} title={c.payTitle} subtitle={c.paySub(state.paymentMilestone?.option === 'full' ? 100 : state.paymentMilestone?.option === 'seventy' ? 70 : 50)} /></div>
      )}
      {s.isRevoking && <div className="ln bk bk-hold" role="status"><p>{c.cancelling}</p></div>}
    </>
  );
}
