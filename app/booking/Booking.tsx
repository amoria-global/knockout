'use client';
import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { radioProps } from '@/lib/a11y/radio';
import type { PublicPackage } from '@/lib/APIs/packages/get-packages/route';
import { displayName } from '@/lib/utils/publicName';
import type { CurrencyCode } from '../components/PaymentCurrencyPreview';
import { WISH_INVITES_FIELD_ID } from '@/lib/wishes/wishInvites';
import { niceName } from '../explore/exploreTitles';
import { metalOf } from '../styles/metal';
import Icon from '../explore/Icon';
import { cutTo, faceOf, groundOf, sized } from '../user/photographers/crop';
import { inPen } from '../user/photographers/roster';
import { useBookCopy, type BookCopy } from './copy';
import Window, { Ask, Choices, Count, dashboardOf, Part, Place, SignIn, useNight } from './parts';
import { findDateConflict, useBooking, type BookingLogic } from './useBooking';
import '../components/sizes.css';
import '../styles/base.css';
import '../styles/metal.css';
import './booking.css';

const XentriPayModal = dynamic(() => import('../components/XentriPayModal'), { ssr: false });
const SEE_IN: CurrencyCode[] = ['RWF', 'USD', 'EUR', 'KES', 'UGX', 'TZS'];
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
/** Money the same way everywhere: the currency first, cents only where they exist. */
export const price = (n: number, cur?: string | null) => `${(cur || 'RWF').toUpperCase()} ${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

/** The month as a wall calendar. A day the photographer is taken is struck through, like in a diary. */
function Month({ s, c, locale }: { s: BookingLogic; c: BookCopy; locale: string }) {
  const { year, month } = s.gateCalendarMonth, lead = (new Date(year, month, 1).getDay() + 6) % 7, days = new Date(year, month + 1, 0).getDate();
  const now = new Date(), today = iso(now.getFullYear(), now.getMonth(), now.getDate()), turn = (by: number) => { const d = new Date(year, month + by, 1); s.setGateCalendarMonth({ year: d.getFullYear(), month: d.getMonth() }); };
  const names = useMemo(() => Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(new Date(2024, 0, 1 + i))), [locale]);
  return (
    <div className="bk-month">
      <p><button type="button" className="bk-round" onClick={() => turn(-1)} disabled={iso(year, month, days) < today || (year === now.getFullYear() && month === now.getMonth())} aria-label={c.monthBack}><Icon name="left" size={20} /></button><b aria-live="polite">{new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(year, month, 1))}</b><button type="button" className="bk-round" onClick={() => turn(1)} aria-label={c.monthOn}><Icon name="right" size={20} /></button></p>
      <div className="bk-days">
        {names.map((n) => <span key={n} aria-hidden="true">{n}</span>)}
        {Array.from({ length: days }, (_, i) => {
          const d = iso(year, month, i + 1), taken = !!findDateConflict(d, s.selectedPhotoBookedDates), past = d < today;
          return <button key={d} type="button" style={i ? undefined : { gridColumnStart: lead + 1 }} disabled={past || taken} data-taken={(taken && !past) || undefined} aria-pressed={d === s.gateDate} aria-label={`${c.day(d)}${taken ? `, ${c.taken}` : ''}`} onClick={() => s.setGateDate(d)}>{i + 1}</button>;
        })}
      </div>
    </div>
  );
}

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
  const { c, locale } = useBookCopy(), night = useNight(), s = useBooking({ isOpen, onClose, preselectedPhotographerId, preselectedPackageId, day }), { state } = s;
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
  if (!isOpen) return null;

  // The list brings a small picture of everybody; the profile only the original, which can be several megabytes.
  const listed = s.photographers.find((p) => p.id === state.selectedPhotographerId), first = preselectedPhotographerId && state.selectedPhotographerId === preselectedPhotographerId ? known : undefined;
  const picked = s.selectedPhotographer ?? listed, shown = first?.name || (picked && displayName(picked)) || '', who = shown ? inPen(niceName(shown)) : '', face = first?.face || (listed && s.getProfileImg(listed)) || (picked && s.getProfileImg(picked)) || null, f = faceOf(face), ground = groundOf(face);
  const studio = s.isStudio, date = state.quickBrief?.eventDate || s.evtDate, dated = state.showAvailabilityGate ? s.gateDate : date;
  const place = studio ? c.theirStudio : state.quickBrief?.eventLocation || s.evtLocation || s.briefLocation;
  const preset = !!preselectedPhotographerId;
  const steps = preset ? [c.stDay, c.stPackage, c.stPay, c.stEvent] : [c.stBrief, c.stWho, c.stDay, c.stPackage, c.stPay, c.stEvent];
  const step = (state.showAvailabilityGate ? 3 : [1, 2, 4, 5, 6][state.currentSlide]) - (preset ? 2 : 0);
  const done = state.bookingSuccess, sign = state.showAuthInline && !done;
  const has = (k: 'STUDIO' | 'OUTDOOR') => (s.packages.length ? s.packages : s.selectedPhotographer?.packages ?? []).some((p) => ((p.serviceType ?? 'OUTDOOR') === 'STUDIO') === (k === 'STUDIO'));

  const facts: [string, string][] = [[c.stDay, dated ? c.day(dated) : ''], [c.where, studio || state.quickBrief || state.currentSlide === 4 ? place : ''], [c.stPackage, s.selectedPkg?.packageName ?? ''], [c.total, s.selectedPkg ? price(s.effectiveTotal, cur) : '']];
  const side = (
    <div className="bk-who" data-empty={!who || undefined} style={ground ? { background: ground } : undefined}>
      {face ? <img key={face} src={first?.here ? face : sized(face, 640)} alt="" onError={(e) => { const i = e.currentTarget; if (i.src === face) i.style.visibility = 'hidden'; else i.src = face; }} data-logo={ground ? '' : undefined} style={f ? cutTo(f, 0.62, 0.23, 0.3) : undefined} /> : <img src="/booking/wedding.webp" alt="" />}
      <div>{who ? <p className="bk-pen">{who}</p> : <p className="bk-big">{c.sideBrief}</p>}<dl>{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd key={v}>{v}</dd></div>)}</dl></div>
    </div>
  );
  const band = who ? <>{face && <img src={first?.here ? face : sized(face, 128)} alt="" />}<span><b>{who}</b>{[dated && c.dayShort(dated), s.selectedPkg && price(s.effectiveTotal, cur)].filter(Boolean).join(' · ')}</span></> : <span><b>{c.book}</b></span>;
  const back = done ? undefined : sign ? () => s.dispatch({ type: 'SHOW_AUTH', value: false })
    : state.showAvailabilityGate ? (state.quickBrief ? () => { s.dispatch({ type: 'CONFIRM_AVAILABILITY' }); s.dispatch({ type: 'SET_SLIDE', slide: 1 }); } : undefined)
      : state.currentSlide === 2 && state.selectedPhotographerId ? () => s.dispatch({ type: 'SHOW_AVAILABILITY_GATE', id: state.selectedPhotographerId! })
        : state.currentSlide > 0 ? () => s.dispatch({ type: 'SET_SLIDE', slide: state.currentSlide - 1 }) : undefined;
  const window_ = { label: c.book, side, band, c, onClose: s.handleClose, busy: state.isSubmitting || s.isRevoking, hidden: s.showPaymentModal, error: s.activeGlobalError, onErrorSeen: s.clearActiveGlobalError, back };
  const kinds = <Choices name={c.kind} value={state.serviceType} onPick={(v) => s.dispatch({ type: 'SET_SERVICE_TYPE', value: v })} options={[{ value: 'OUTDOOR', label: c.atEvent, note: c.atEventLine, sign: 'pin' }, { value: 'STUDIO', label: c.inStudio, note: c.inStudioLine, sign: 'home' }]} />;

  let view;
  if (done) {
    const paid = !!s.paymentDeclarationId, events = dashboardOf(s.user?.customerType);
    view = (
      <Window {...window_} turn="done" title={paid ? c.doneTitle : c.savedTitle} line={paid ? c.doneLine(who) : c.savedLine}
        foot={<><button type="button" className="ln-text" onClick={() => { window.location.href = events; }}>{c.allEvents}</button><button type="button" className="ln-btn ln-btn-pink" onClick={() => { window.location.href = state.createdEventId ? `${events}/${encodeURIComponent(state.createdEventId)}${paid ? '' : '?pay=1'}` : events; }}>{c.follow}</button></>}>
        <ol className="bk-next">{(paid ? c.afterPaid : c.afterSaved).map((x) => <li key={x}>{x}</li>)}</ol>
      </Window>
    );
  } else if (state.showAvailabilityGate) {
    view = (
      <Window {...window_} turn="day" step={step} steps={steps} title={c.whichDay(who)} line={c.whichDayLine} error={s.gateDateIsPast ? c.past : s.gateDateConflict ? c.takenLong : window_.error} onErrorSeen={s.gateDateIsPast || s.gateDateConflict ? undefined : s.clearActiveGlobalError}
        foot={<><p>{s.gateCanProceed && <b>{c.day(s.gateDate)}</b>}</p><button type="button" className="ln-btn ln-btn-pink" disabled={!s.gateCanProceed} onClick={s.confirmAvailability}>{s.gateCanProceed ? c.takeDay : c.pickDay}</button></>}>
        {has('STUDIO') && has('OUTDOOR') && kinds}
        <Month s={s} c={c} locale={locale === 'en' ? 'en-GB' : locale} />
        <label className="bk-type">{c.typeDay}<input type="date" value={s.gateDate} min={new Date().toISOString().split('T')[0]} onChange={(e) => { const v = e.target.value; s.setGateDate(v); const [y, m] = v.split('-').map(Number); if (y > 2000 && m) s.setGateCalendarMonth({ year: y, month: m - 1 }); }} /></label>
      </Window>
    );
  } else if (sign) {
    view = <Window {...window_} turn={s.authStep} title={s.authStep === 'otp' ? c.codeTitle : s.authStep === 'signup' ? c.signUpTitle : c.logInTitle} line={s.authStep === 'otp' ? undefined : c.signWhy}><SignIn s={s} c={c} /></Window>;
  } else if (state.currentSlide === 0) {
    view = (
      <Window {...window_} turn="brief" step={step} steps={steps} title={studio ? c.briefStudio : c.brief} line={c.briefLine} foot={<><p /><button type="button" className="ln-btn ln-btn-pink" onClick={() => { tellWishes(); s.handleBriefNext(); }}>{c.find}</button></>}>
        {kinds}
        <div className="bk-two">
          <Ask label={c.when}><input type="date" value={s.briefDate} min={new Date().toISOString().split('T')[0]} onChange={(e) => s.setBriefDate(e.target.value)} /></Ask>
          {studio ? <p className="bk-tip">{c.studioTip}</p> : <Ask label={c.where}><Place value={s.briefLocation} onChange={s.setBriefLocation} onPick={(p) => s.setBriefLocation(`${p.title}${p.subtitle ? `, ${p.subtitle}` : ''}`)} found={s.briefLocSuggestions} looking={s.loadingBriefLocGoogle} open={s.briefLocFocused} setOpen={s.setBriefLocFocused} placeholder={c.placeHint} c={c} /></Ask>}
        </div>
        <Part label={c.upTo} note={c.upToLine}>
          <div className="bk-money"><select aria-label={c.currency} value={s.briefCurrency} onChange={(e) => s.setBriefCurrency(e.target.value)}>{(s.currencies.length ? s.currencies.map((x) => x.code || x.symbol || '').filter(Boolean) : ['RWF']).map((x) => <option key={x}>{x}</option>)}</select><input type="text" inputMode="numeric" aria-label={c.upTo} value={s.briefBudgetMax ? s.briefBudgetMax.toLocaleString('en-US') : ''} placeholder={c.noLimit} onChange={(e) => s.setBriefBudgetMax(parseInt(e.target.value.replace(/\D/g, ''), 10) || 0)} /></div>
        </Part>
        <Part label={c.matters}><div className="ln-chips">{Object.entries(c.wishes).map(([k, label]) => <button key={k} type="button" className="ln-chip" aria-pressed={s.briefPrefs.includes(k)} onClick={() => s.setBriefPrefs((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]))}>{label}</button>)}</div></Part>
      </Window>
    );
  } else if (state.currentSlide === 1) {
    const list = s.filteredPhotographers;
    view = (
      <Window {...window_} turn="who" step={step} steps={steps} title={s.photographersLoading ? c.looking : s.peopleLost ? c.lost : list.length ? c.free(list.length) : c.nobody} line={s.photographersLoading ? undefined : s.peopleLost ? c.lostLine : list.length ? c.freeLine(c.day(date)) : c.nobodyLine}>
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
    view = (
      <Window {...window_} turn="pay" step={step} steps={steps} title={c.howPay} line={c.howPayLine(price(s.effectiveTotal, cur))}
        foot={<><p><small>{c.now}</small><b>{price(plan[0].amount, cur)}</b></p><button type="button" className="ln-btn ln-btn-pink" onClick={s.handleMilestoneNext}>{c.takePlan}</button></>}>
        <Choices name={c.howPay} value={s.milestoneOption} onPick={s.setMilestoneOption} options={(['half', 'seventy', 'full'] as const).map((k) => ({ value: k, label: c.plans[k], note: c.planLines[k] }))} />
        <div className="bk-plan" style={{ '--now': `${plan[0].percentage}%` } as React.CSSProperties}>
          <i aria-hidden="true" />
          <p><span>{c.now}</span><b>{money(plan[0].amount)}</b></p>{plan[1] && <p><span>{c.later}</span><b>{money(plan[1].amount)}</b></p>}
        </div>
        <label className="bk-type">{c.seeIn}<select value={seen} onChange={(e) => s.setDisplayCurrency(e.target.value as CurrencyCode)}>{[...new Set([cur, ...SEE_IN])].map((x) => <option key={x}>{x}</option>)}</select></label>
        {seen !== cur && <p className="ln-fine">{c.seeOnly(cur)}</p>}
        <p className="bk-tip"><b>{c.safe}</b> {c.safeLine}</p>
      </Window>
    );
  } else {
    const locked = state.quickBrief?.eventDate || s.evtDate;
    view = (
      <Window {...window_} turn="event" step={step} steps={steps} title={c.tellEvent} line={c.tellEventLine(who)}
        foot={<><p><small>{c.now}</small><b>{s.selectedPkg ? price(s.computeMilestones(s.milestoneOption).milestones[0].amount, cur) : ''}</b></p><button type="button" className="ln-btn ln-btn-pink" disabled={state.isSubmitting} onClick={s.handleCompleteBooking}>{state.isSubmitting ? c.booking : c.finish}</button></>}>
        {locked && <p className="bk-fixed"><Icon name="check" size={20} /><span><b>{c.day(locked)}</b></span><button type="button" className="ln-text" onClick={() => state.selectedPhotographerId && s.dispatch({ type: 'SHOW_AVAILABILITY_GATE', id: state.selectedPhotographerId })}>{c.change}</button></p>}
        <Ask label={c.evName}><input type="text" data-cap="sentence" value={s.evtTitle} onChange={(e) => s.setEvtTitle(e.target.value)} placeholder={c.evNameHint} /></Ask>
        <div className="bk-two"><Ask label={c.starts}><input type="time" value={s.evtStartTime} onChange={(e) => s.setEvtStartTime(e.target.value)} /></Ask><Ask label={<>{c.ends} <i>{c.optional}</i></>}><input type="time" value={s.evtEndTime} onChange={(e) => s.setEvtEndTime(e.target.value)} /></Ask></div>
        {!state.quickBrief && <Ask label={c.where}><input type="text" value={s.evtLocation} onChange={(e) => s.setEvtLocation(e.target.value)} placeholder="Kigali" /></Ask>}
        <Ask label={<>{c.venue} <i>{c.optional}</i></>}><Place value={s.evtVenueName} onChange={s.setEvtVenueName} onPick={(p) => s.setEvtVenueName(p.fullText)} found={s.venueLocSuggestions} looking={s.loadingVenueLocGoogle} open={s.venueLocFocused} setOpen={s.setVenueLocFocused} placeholder={c.placeHint} c={c} /></Ask>
        <div className="bk-two"><Ask label={<>{c.evKind} <i>{c.optional}</i></>}><select value={s.evtType} onChange={(e) => s.setEvtType(e.target.value)}><option value="">{c.choose}</option>{s.eventTypes.map((t) => <option key={t.id} value={t.name}>{c.say(t.name)}</option>)}</select></Ask><Ask label={<>{c.guests} <i>{c.optional}</i></>}><input type="text" inputMode="numeric" value={s.evtGuests} onChange={(e) => s.setEvtGuests(parseInt(e.target.value.replace(/\D/g, ''), 10) || '')} placeholder="120" /></Ask></div>
        <Ask label={<>{c.evNotes} <i>{c.optional}</i></>}><textarea rows={3} value={s.evtDescription} onChange={(e) => s.setEvtDescription(e.target.value)} placeholder={c.evNotesHint} /></Ask>
        {s.isCoordinator && (
          <Part label={c.coordinator}>
            <Ask label={c.organizer}><input type="text" value={s.evtOrganizer} onChange={(e) => s.setEvtOrganizer(e.target.value)} /></Ask>
            <Ask label={<>{c.tags} <i>{c.optional}</i></>} note={c.tagsNote}><input type="text" value={tag} onChange={(e) => setTag(e.target.value)} onBlur={() => { const v = tag.trim(); if (v && !s.evtTags.includes(v)) s.setEvtTags((t) => [...t, v]); setTag(''); }} onKeyDown={(e) => { if (e.key !== 'Enter' && e.key !== ',') return; e.preventDefault(); const v = tag.trim(); if (v && !s.evtTags.includes(v)) s.setEvtTags((t) => [...t, v]); setTag(''); }} /></Ask>
            {s.evtTags.length > 0 && <div className="ln-chips">{s.evtTags.map((t) => <button key={t} type="button" className="ln-chip" aria-pressed aria-label={`${c.takeOut} ${t}`} onClick={() => s.setEvtTags((all) => all.filter((x) => x !== t))}>{t} ✕</button>)}</div>}
            <div className="bk-two"><Ask label={<>{c.streamFee} <i>{c.optional}</i></>} note={c.streamFeeNote}><span className="bk-money"><select aria-label={c.currency} value={s.evtStreamFeeCurrencyId} onChange={(e) => s.setEvtStreamFeeCurrencyId(e.target.value)}>{s.currencies.map((x) => <option key={x.id} value={x.id}>{x.code || x.symbol}</option>)}</select><input type="text" inputMode="numeric" value={s.evtStreamFee} placeholder="0" onChange={(e) => s.setEvtStreamFee(parseInt(e.target.value.replace(/\D/g, ''), 10) || '')} /></span></Ask>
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
