'use client';
import { useEffect, useState, type ReactNode } from 'react';
import {
  DIGITAL_DEADLINE_CUSTOM_OPTIONS, DIGITAL_DEADLINE_PRESETS, EDITING_STYLES, EXPRESS_MAJOR_EVENT_MIN_BUDGET_RWF, getEventTypePresetsForClient, isOrganizationOnlyCategory, LONG_VIDEO_DURATIONS, paperDimensions, PHOTO_ALBUM_PRINTS, PHOTO_ALBUM_SIZES,
  PHOTO_BOOK_PHOTO_CUSTOM_OPTIONS, PHOTO_BOOK_PHOTO_PRESETS, PHOTO_BOOK_SIZES, POPULAR_VENUES_BY_CITY, PRINT_COLLECTION_METHODS, PRINT_PRODUCTION_TIMES, SHORT_VIDEO_DURATIONS, USAGE_RIGHTS, WALL_PORTRAIT_FRAMES, WALL_PORTRAIT_SIZES,
  type ClientEntityType, type DigitalCoverageMode, type EventSessionType, type HybridOfferDraft,
} from '@/lib/hybrid/offerBrief';
import { useBookCopy, type BookCopy } from './copy';
import Window, { Ask, Choices, Count, dashboardOf, Part, Place, posterOf, SignIn } from './parts';
import { addDaysToIso, formatWithCommas, isoDate, nextWeekday, useOffer } from './useOffer';
import '../components/sizes.css';
import '../styles/base.css';
import './booking.css';

const PROPOSE = 'Propose production & handover date', HOME = 'Deliver to my home address';

const formatRwf = (n: number) => `RWF ${n.toLocaleString('en-US')}`;

/** A sheet of paper in its true shape, so that "A4" or "60 x 90" can be pictured. */
function Paper({ size }: { size: string }) {
  const d = paperDimensions(size);
  return d ? <i className="bk-paper" style={{ aspectRatio: `${d.w} / ${d.h}` }} aria-hidden="true" /> : null;
}

/** One thing that can be ordered: how many, and once there is one, how it should be. */
function Item({ name, note, n, onChange, step, children, c }: { name: string; note?: string; n: number; onChange: (n: number) => void; step?: number; children?: ReactNode; c: BookCopy }) {
  return <div className="bk-item" data-on={n > 0 || undefined}><div><span><b>{name}</b>{note && <small>{note}</small>}</span><Count label={name} value={n} onChange={onChange} step={step} c={c} /></div>{n > 0 && children && <div className="bk-how">{children}</div>}</div>;
}

/**
 * Post my event: what it is, what is wanted from it, when it has to be there and for how much. Beside the questions a poster of the event
 * builds itself. Photographers who are free answer, and the person chooses. The rules are in useOffer.ts.
 */
export default function Offer({ isOpen, onClose, initialStep = 'session', onChooseBrowse }: { isOpen: boolean; onClose: () => void; initialStep?: 'select' | 'session' | 1; onChooseBrowse?: () => void }) {
  const { c } = useBookCopy(), s = useOffer({ isOpen, onClose, initialStep }), { draft: d, updateDraft: set, step } = s;
  const [more, setMore] = useState(false), [shot, setShot] = useState(posterOf('Wedding'));
  const begun = step !== 'select' && step !== 'session';
  // The poster changes when the new picture is there.
  const wanted = posterOf(begun ? d.eventTypeKey : 'Wedding');
  useEffect(() => { if (!isOpen || wanted === shot) return; let on = true; const i = new Image(); i.src = wanted; i.decode().then(() => on && setShot(wanted), () => {}); return () => { on = false; }; }, [wanted, shot, isOpen]);
  if (!isOpen) return null;

  const kind = c.say(d.eventTypeKey || 'Event'), n = typeof step === 'number' ? step : 0, photos = d.coverageMode !== 'VIDEO', films = d.coverageMode !== 'PHOTOGRAPHY';
  const { min, max } = s.clientBudgetNumbers, offer = n >= 4 || step === 'auth' || step === 'done' ? s.effectiveBudget : { min, max };
  const range = (a?: number, b?: number) => (b ? (a ? `RWF ${a.toLocaleString('en-US')} ${c.to} ${b.toLocaleString('en-US')}` : c.upToMoney(`RWF ${b.toLocaleString('en-US')}`)) : '');
  const wants = [photos && d.editedPhotos ? c.photos(d.editedPhotos) : '', films && d.shortVideosQty ? c.shorts(d.shortVideosQty) : '', films && d.longVideosQty ? c.films(d.longVideosQty) : '', d.photoBooksQty ? c.books(d.photoBooksQty) : '', d.photoAlbumsQty ? c.albums(d.photoAlbumsQty) : '', d.wallPortraitsQty ? c.portraits(d.wallPortraitsQty) : '', d.liveStream ? c.live : '', d.droneCapturing ? c.drone : ''].filter(Boolean);
  const steps = [c.stEvent, c.stWants, c.stBudget, c.stPrice, c.stCheck];

  const side = (
    <div className="bk-poster">
      <img key={shot} src={shot} alt="" />
      <div>
        {begun ? <><p className="bk-pen" key={kind}>{kind}</p><p className="bk-poster-day">{d.date ? c.day(d.date) : ''}</p><p>{[d.startTime && d.endTime ? `${d.startTime} ${c.to} ${d.endTime}` : '', [d.venue.trim(), d.city].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}</p>
          {(n >= 2 || !n) && wants.length > 0 && <ul>{wants.map((w) => <li key={w}>{w}</li>)}</ul>}{(n >= 3 || !n) && range(offer.min, offer.max) && <p className="bk-poster-money">{range(offer.min, offer.max)}</p>}</> : <p className="bk-big">{c.sideOffer}</p>}
      </div>
    </div>
  );
  const band = <>{<img src={shot} alt="" />}<span><b>{begun ? kind : c.post}</b>{begun ? [d.date ? c.dayShort(d.date) : '', d.city].filter(Boolean).join(' · ') : ''}</span></>;
  const base = { label: c.post, side, band, c, onClose, busy: s.submitting || s.discardingDraft, error: s.errorMsg || (step === 'auth' ? s.authError : '') || s.optionsError || '', onErrorSeen: () => { s.setErrorMsg(null); s.setAuthError(''); s.setOptionsError(null); }, back: step === 'done' || step === 'select' ? undefined : step === 'session' && initialStep !== 'select' ? undefined : s.goBack };
  const go = (label: string, act: () => unknown, left?: ReactNode, off = false) => <><p>{left ?? (s.savingDraft ? <small>{c.saving}</small> : null)}</p><button type="button" className="ln-btn ln-btn-pink" disabled={off} onClick={() => { void act(); }}>{label}</button></>;
  const pick = (value: string, list: readonly (string | number)[], change: (v: string) => void, label: string, word: (v: string) => string = c.say) => <label>{label}<select value={value} onChange={(e) => change(e.target.value)}>{[...new Set([...list.map(String), value])].map((v) => <option key={v} value={v}>{word(v)}</option>)}</select></label>;
  const toSession = (t: EventSessionType) => {
    set(t === 'INDOOR'
      ? { sessionType: 'INDOOR', eventTypeKey: d.clientType === 'ORGANIZATION' ? 'Corporate Headshots' : 'Studio Portrait', startTime: '10:00', endTime: '12:00', editedPhotos: 50, shortVideosQty: 1, longVideosQty: 0, photoBooksQty: 0, wallPortraitsQty: 1 }
      : { sessionType: 'OUTDOOR', eventTypeKey: d.clientType === 'ORGANIZATION' ? 'Conference' : 'Wedding', startTime: '06:00', endTime: '22:00', editedPhotos: 300, shortVideosQty: 2, longVideosQty: 1, photoBooksQty: 1, wallPortraitsQty: 2 });
    s.setStep(1);
  };

  if (s.resumePromptDraft) {
    const r = s.resumePromptDraft;
    return <Window {...base} back={undefined} turn="resume" title={c.resume} line={c.resumeLine(c.say(r.draft.eventTypeKey || 'Event'), r.draft.city || 'Kigali')} foot={<><button type="button" className="ln-text" disabled={s.discardingDraft} onClick={() => { void s.discardDraft(); }}>{c.fresh}</button><button type="button" className="ln-btn ln-btn-pink" disabled={s.discardingDraft} onClick={s.resumeDraft}>{c.goOn}</button></>}><p className="bk-tip">{c.resumeNote}</p></Window>;
  }

  if (step === 'select') {
    return (
      <Window {...base} turn="select" title={c.twoWays} line={c.twoWaysLine}>
        <div className="bk-ways">
          <button type="button" className="ck-keep-radius" onClick={() => { onClose(); onChooseBrowse?.(); }}><img src="/booking/portrait.webp" alt="" /><span><b>{c.wayChoose}</b>{c.wayChooseLine}</span></button>
          <button type="button" className="ck-keep-radius" onClick={() => s.setStep('session')}><img src="/booking/birthday.webp" alt="" /><span><b>{c.wayPost}</b>{c.wayPostLine}</span></button>
        </div>
      </Window>
    );
  }
  if (step === 'session') {
    return (
      <Window {...base} turn="session" title={c.whereShoot} line={c.whereShootLine}>
        <div className="bk-ways">
          <button type="button" className="ck-keep-radius" onClick={() => toSession('OUTDOOR')}><img src="/booking/tradition.webp" alt="" /><span><b>{c.atEvent}</b>{c.outdoorLine}</span></button>
          <button type="button" className="ck-keep-radius" onClick={() => toSession('INDOOR')}><img src="/booking/fashion.webp" alt="" /><span><b>{c.inStudio}</b>{c.indoorLine}</span></button>
        </div>
      </Window>
    );
  }

  if (step === 1) {
    const presets = getEventTypePresetsForClient(d.clientType, d.sessionType), known = new Set(presets.map((p) => p.key.toLowerCase()));
    const others = (s.options?.eventTypes ?? []).filter((t) => !known.has(t.name.toLowerCase()) && !(d.clientType === 'INDIVIDUAL' && isOrganizationOnlyCategory(t.name)));
    const custom = !presets.some((p) => p.key !== 'Other' && p.key.toLowerCase() === d.eventTypeKey.toLowerCase()), openOther = s.showOtherEventTypes || custom;
    /** Another setting or another kind of client has other events; the one that was chosen stays when it is among them. */
    const moveTo = (client: ClientEntityType, session: EventSessionType, rest: Partial<HybridOfferDraft>) => {
      const next = getEventTypePresetsForClient(client, session), stays = next.some((p) => p.key !== 'Other' && p.key.toLowerCase() === d.eventTypeKey.toLowerCase());
      set({ ...rest, ...(stays ? {} : { eventTypeKey: next.find((p) => p.key !== 'Other')?.key || 'Wedding', eventTypeId: '' }) });
      s.setShowOtherEventTypes(false);
    };
    const days: [string, string][] = [[c.tomorrow, isoDate(new Date(Date.now() + 86400000))], [c.thisSat, isoDate(nextWeekday(6, 0))], [c.nextSat, isoDate(nextWeekday(6, 1))]];
    return (
      <Window {...base} turn="1" step={1} steps={steps} title={c.whatEvent} foot={go(c.next, s.goNext)}>
        <div className="bk-two">
          <Part label={c.forWhom}><Choices look="chips" name={c.forWhom} value={d.clientType} onPick={(v) => moveTo(v, d.sessionType, { clientType: v, usageRights: v === 'ORGANIZATION' ? 'Commercial & brand' : 'Personal & family' })} options={[{ value: 'INDIVIDUAL' as ClientEntityType, label: c.person }, { value: 'ORGANIZATION' as ClientEntityType, label: c.company }]} /></Part>
          <Part label={c.kind}><Choices look="chips" name={c.kind} value={d.sessionType} onPick={(v) => moveTo(d.clientType, v, { sessionType: v })} options={[{ value: 'OUTDOOR' as EventSessionType, label: c.atEvent }, { value: 'INDOOR' as EventSessionType, label: c.inStudio }]} /></Part>
        </div>
        <Part label={c.evKind}>
          <div className="ln-chips">{presets.map((p) => { const other = p.key === 'Other', on = other ? openOther : !openOther && d.eventTypeKey.toLowerCase() === p.key.toLowerCase(); return <button key={p.key} type="button" className="ln-chip" aria-pressed={on} onClick={() => { if (other) { s.setShowOtherEventTypes(true); return; } s.setShowOtherEventTypes(false); set({ eventTypeKey: p.key, eventTypeId: s.options?.eventTypes.find((t) => t.name.toLowerCase() === p.key.toLowerCase())?.id || '' }); }}>{c.say(p.label)}</button>; })}</div>
          {openOther && others.length > 0 && <div className="ln-chips bk-sub">{others.map((t) => <button key={t.id} type="button" className="ln-chip" aria-pressed={d.eventTypeKey.toLowerCase() === t.name.toLowerCase()} onClick={() => set({ eventTypeKey: t.name, eventTypeId: t.id })}>{c.say(t.name)}</button>)}</div>}
        </Part>
        <Part label={c.when} note={s.minutes > 0 ? c.lasts([s.minutes >= 60 ? c.hours(Math.floor(s.minutes / 60)) : '', s.minutes % 60 ? `${s.minutes % 60} min` : ''].filter(Boolean).join(' ')) : undefined}>
          <div className="ln-chips">{days.map(([label, v]) => <button key={label} type="button" className="ln-chip" aria-pressed={d.date === v} onClick={() => set({ date: v })}>{label}</button>)}</div>
          <div className="bk-three"><Ask label={c.date}><input type="date" min={isoDate(new Date())} value={d.date} onChange={(e) => set({ date: e.target.value })} /></Ask>{([['startTime', c.starts], ['endTime', c.ends]] as const).map(([k, label]) => <Ask key={k} label={label}><select value={d[k]} onChange={(e) => set({ [k]: e.target.value })}>{[...new Set([...s.slots, d[k]])].sort().map((t) => <option key={t}>{t}</option>)}</select></Ask>)}</div>
        </Part>
        <Part label={c.where}>
          <div className="bk-city"><Ask label={c.city}><select value={d.city} onChange={(e) => set({ city: e.target.value })}>{(s.options?.cities?.length ? s.options.cities.map((x) => x.name) : ['Kigali', 'Musanze', 'Rubavu', 'Huye']).map((x) => <option key={x}>{x}</option>)}</select></Ask>
            <Ask label={c.venue}><Place value={d.venue} onChange={(v) => set({ venue: v })} onPick={(p) => set({ venue: p.fullText, ...(p.city && s.options?.cities.some((x) => x.name === p.city) ? { city: p.city } : {}) })} found={s.venueSearchResults} looking={s.loadingVenueGoogle} open={s.venueFocused} setOpen={s.setVenueFocused} placeholder={c.placeHint} c={c} /></Ask></div>
          <div className="ln-chips bk-sub">{(POPULAR_VENUES_BY_CITY[d.city] || POPULAR_VENUES_BY_CITY.Kigali).map((v) => <button key={v} type="button" className="ln-chip" aria-pressed={d.venue === v} onClick={() => set({ venue: v })}>{v}</button>)}</div>
        </Part>
      </Window>
    );
  }

  if (step === 2) {
    const yes: { k: 'liveStream' | 'droneCapturing' | 'instantWishesAndMemories' | 'instantUpdates'; label: string; note: string }[] = [{ k: 'instantUpdates', label: c.sameDay, note: c.sameDayLine }, { k: 'liveStream', label: c.liveLong, note: c.liveLine }, { k: 'droneCapturing', label: c.drone, note: c.droneLine }, { k: 'instantWishesAndMemories', label: c.wishesWord, note: c.wishesLine }];
    return (
      <Window {...base} turn="2" step={2} steps={steps} title={c.whatWants} line={c.whatWantsLine} foot={go(c.next, s.goNext)}>
        <Choices look="chips" name={c.whatWants} value={d.coverageMode} onPick={(m) => set({ coverageMode: m, ...(m === 'VIDEO' ? { editedPhotos: 0 } : d.editedPhotos === 0 ? { editedPhotos: 300 } : {}) })} options={[{ value: 'BOTH' as DigitalCoverageMode, label: c.both }, { value: 'PHOTOGRAPHY' as DigitalCoverageMode, label: c.photosWord }, { value: 'VIDEO' as DigitalCoverageMode, label: c.videosWord }]} />
        <div className="bk-items">
          {photos && <Item name={c.editedPhotos} n={d.editedPhotos} onChange={(v) => set({ editedPhotos: v })} step={50} c={c} />}
          {films && <Item name={c.shortVideos} note={c.shortNote} n={d.shortVideosQty} onChange={(v) => set({ shortVideosQty: v })} c={c}>{pick(d.shortVideosDuration, SHORT_VIDEO_DURATIONS, (v) => set({ shortVideosDuration: v }), c.lengthEach)}</Item>}
          {films && <Item name={c.longVideos} note={c.longNote} n={d.longVideosQty} onChange={(v) => set({ longVideosQty: v })} c={c}>{pick(d.longVideosDuration, LONG_VIDEO_DURATIONS, (v) => set({ longVideosDuration: v }), c.lengthUpTo)}</Item>}
        </div>
        <Part label={c.prints}>
          <div className="bk-items">
            <Item name={c.photoBooks} n={d.photoBooksQty} onChange={(v) => set({ photoBooksQty: v })} c={c}><Paper size={d.photoBookSize} />{pick(d.photoBookSize, PHOTO_BOOK_SIZES, (v) => set({ photoBookSize: v }), c.size)}{pick(String(d.photoBookPhotos), [...PHOTO_BOOK_PHOTO_PRESETS, ...PHOTO_BOOK_PHOTO_CUSTOM_OPTIONS].sort((a, b) => a - b), (v) => set({ photoBookPhotos: Number(v) }), c.photosIn)}</Item>
            <Item name={c.photoAlbums} n={d.photoAlbumsQty} onChange={(v) => set({ photoAlbumsQty: v })} c={c}><Paper size={d.photoAlbumSize} />{pick(d.photoAlbumSize, PHOTO_ALBUM_SIZES, (v) => set({ photoAlbumSize: v }), c.size)}{pick(d.photoAlbumPrints, PHOTO_ALBUM_PRINTS, (v) => set({ photoAlbumPrints: v }), c.photosIn)}</Item>
            <Item name={c.wallPortraits} n={d.wallPortraitsQty} onChange={(v) => set({ wallPortraitsQty: v })} c={c}><Paper size={d.wallPortraitSize} />{pick(d.wallPortraitSize, WALL_PORTRAIT_SIZES, (v) => set({ wallPortraitSize: v }), c.size)}{pick(d.wallPortraitFrame, WALL_PORTRAIT_FRAMES, (v) => set({ wallPortraitFrame: v }), c.frame)}</Item>
          </div>
        </Part>
        <Part label={c.onTheDay}><div className="bk-yes">{yes.map((y) => <label key={y.k}><input type="checkbox" checked={d[y.k]} onChange={(e) => set({ [y.k]: e.target.checked })} /><span><b>{y.label}</b><small>{y.note}</small></span></label>)}</div></Part>
        <button type="button" className="ln-text" aria-expanded={more} onClick={() => setMore(!more)}>{c.moreWishes}</button>
        {more && <div className="bk-two"><Ask label={c.style}><select value={d.editingStyle} onChange={(e) => set({ editingStyle: e.target.value })}>{EDITING_STYLES.map((x) => <option key={x} value={x}>{c.say(x)}</option>)}</select></Ask><Ask label={c.usage}><select value={d.usageRights} onChange={(e) => set({ usageRights: e.target.value })}>{USAGE_RIGHTS.map((x) => <option key={x} value={x}>{c.say(x)}</option>)}</select></Ask></div>}
      </Window>
    );
  }

  if (step === 3) {
    const prints = d.photoBooksQty + d.photoAlbumsQty + d.wallPortraitsQty > 0, own = d.budgetMode === 'FLEXIBLE';
    return (
      <Window {...base} turn={s.analyzingPackagesPreloader ? '3w' : '3'} back={s.analyzingPackagesPreloader ? undefined : base.back} step={3} steps={steps} title={s.analyzingPackagesPreloader ? c.pricing : c.whenBudget} foot={go(s.analyzingPackagesPreloader ? c.pricing : c.next, s.goNext, undefined, s.analyzingPackagesPreloader)}>
        {s.analyzingPackagesPreloader ? <><p className="bk-line" role="status">{c.pricingLine}</p><i className="bk-wait" /><i className="bk-wait" /></> : (
          <>
            <Part label={c.filesBy} note={c.afterEvent}><Choices look="chips" name={c.filesBy} value={d.digitalDeadline} onPick={(v) => set({ digitalDeadline: v })} options={['24 hours', '2 days', '3 days', ...DIGITAL_DEADLINE_PRESETS, '21 days', '30 days'].filter((x) => (DIGITAL_DEADLINE_PRESETS as readonly string[]).includes(x) || (DIGITAL_DEADLINE_CUSTOM_OPTIONS as readonly string[]).includes(x)).map((x) => ({ value: x, label: c.say(x) }))} /></Part>
            {s.clientEstimatedPricing.isExpressMajorFloor && <p className="bk-tip">{c.fastFloor(formatRwf(EXPRESS_MAJOR_EVENT_MIN_BUDGET_RWF))}</p>}
            {prints && (
              <Part label={c.printsBy}>
                <div className="bk-two"><Ask label={c.printTime}><select value={d.printProductionTime} onChange={(e) => set({ printProductionTime: e.target.value, ...(e.target.value === PROPOSE && !d.printProposedDate ? { printProposedDate: addDaysToIso(d.date, 14) } : {}) })}>{PRINT_PRODUCTION_TIMES.map((x) => <option key={x} value={x}>{c.say(x)}</option>)}</select></Ask>
                  <Ask label={c.printTo}><select value={d.printCollectionMethod} onChange={(e) => set({ printCollectionMethod: e.target.value })}>{PRINT_COLLECTION_METHODS.map((x) => <option key={x} value={x}>{c.say(x)}</option>)}</select></Ask></div>
                {d.printProductionTime === PROPOSE && <><div className="ln-chips bk-sub">{[7, 14, 21].map((x) => { const v = addDaysToIso(d.date, x); return <button key={x} type="button" className="ln-chip" aria-pressed={d.printProposedDate === v} onClick={() => set({ printProposedDate: v })}>{c.daysAfter(x)}</button>; })}</div><Ask label={c.printDay}><input type="date" min={d.date || isoDate(new Date())} value={d.printProposedDate} onChange={(e) => set({ printProposedDate: e.target.value })} /></Ask></>}
                {d.printCollectionMethod === HOME && <Ask label={c.address}><Place value={d.printDeliveryAddress} onChange={(v) => set({ printDeliveryAddress: v })} onPick={(p) => set({ printDeliveryAddress: `${p.title}, ${p.subtitle}` })} found={s.deliveryAddrSearchResults} looking={s.loadingDeliveryGoogle} open={s.deliveryAddrFocused} setOpen={s.setDeliveryAddrFocused} placeholder={c.addressHint} c={c} /></Ask>}
              </Part>
            )}
            <Part label={c.yourBudget} note={c.yourBudgetLine}>
              <div className="ln-chips">{s.budgetRangePresets.map((p, i, all) => <button key={p.label} type="button" className="ln-chip" aria-pressed={!own && min === p.min && max === p.max} onClick={() => set({ budgetMode: 'PRESET', minBudgetInput: formatWithCommas(p.min), maxBudgetInput: formatWithCommas(p.max) })}>{i === all.length - 1 ? c.fromMoney(`RWF ${p.min.toLocaleString('en-US')}`) : range(p.min, p.max)}</button>)}<button type="button" className="ln-chip" aria-pressed={own} onClick={() => set({ budgetMode: 'FLEXIBLE' })}>{c.ownNumbers}</button></div>
              {own && <div className="bk-two"><Ask label={c.atLeast}><input type="text" inputMode="numeric" value={d.minBudgetInput} placeholder="300,000" onChange={(e) => set({ minBudgetInput: formatWithCommas(e.target.value) })} /></Ask><Ask label={c.atMost}><input type="text" inputMode="numeric" value={d.maxBudgetInput} placeholder="420,000" onChange={(e) => set({ maxBudgetInput: formatWithCommas(e.target.value) })} /></Ask></div>}
            </Part>
          </>
        )}
      </Window>
    );
  }

  if (step === 4) {
    const e = s.estimatedPricing, a = s.packageAnalysis, chosen = d.packageOption === 'WITHIN_BUDGET' ? e.low : d.packageOption === 'PRIORITY' ? e.priority : e.recommended;
    const tiers = [{ v: 'WITHIN_BUDGET' as const, name: c.tierLow, money: e.low, line: c.tierLowLine }, { v: 'RECOMMENDED' as const, name: c.tierAll, money: e.recommended, line: c.tierAllLine(c.say(d.digitalDeadline)) }, { v: 'PRIORITY' as const, name: c.tierFast, money: e.priority, line: c.tierFastLine }];
    return (
      <Window {...base} turn="4" step={4} steps={steps} title={c.fairPrice} line={a.totalPackagesSearched > 0 ? c.fromReal(a.totalPackagesSearched) : c.fromGuide}
        foot={<><button type="button" className="ln-text" onClick={() => { set({ pricingDecision: 'MY_OFFER_ANYWAY' }); s.setStep(5); }}>{c.keepMine(range(min, max))}</button><button type="button" className="ln-btn ln-btn-pink" onClick={() => { set({ pricingDecision: 'RECOMMENDED', minBudgetInput: formatWithCommas(Math.round((chosen * 0.9) / 10000) * 10000), maxBudgetInput: formatWithCommas(chosen) }); s.setStep(5); }}>{c.takePrice(formatRwf(chosen))}</button></>}>
        <Choices name={c.fairPrice} value={d.packageOption} onPick={(v) => set({ packageOption: v })} options={tiers.map((t) => ({ value: t.v, label: <><span>{t.name}</span><strong>{formatRwf(t.money)}</strong></>, note: <>{t.line}{max && t.money > max ? <> <em>{c.above(formatRwf(t.money - max))}</em></> : null}</> }))} />
        {a.selectedItemsAnalysis.length > 0 && <details className="bk-why"><summary>{c.whyPrice}</summary><p>{c.whyPriceLine}</p><dl>{a.selectedItemsAnalysis.map((i) => <div key={i.itemKey}><dt>{c.say(i.itemLabel)}</dt><dd>{s.clientCurrency} {i.averagePrice.toLocaleString('en-US')}</dd></div>)}<div><dt>{c.together}</dt><dd>{s.clientCurrency} {a.totalSummation.toLocaleString('en-US')}</dd></div></dl></details>}
        <ul className="bk-rules">{c.rules.map((r) => <li key={r}>{r}</li>)}</ul>
      </Window>
    );
  }

  if (step === 5) {
    const fit = s.preview?.matchCount ?? s.preview?.count, part = (title: string, to: 1 | 2 | 3, rows: [string, string][]) => <section className="bk-check"><h3>{title}<button type="button" className="ln-text" aria-label={`${c.change}: ${title}`} onClick={() => s.setStep(to)}>{c.change}</button></h3><dl>{rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>;
    const print = d.photoBooksQty + d.photoAlbumsQty + d.wallPortraitsQty > 0;
    return (
      <Window {...base} turn="5" step={5} steps={steps} title={c.looksGood} line={s.previewLoading ? c.counting : typeof fit === 'number' ? c.fits(fit) : c.looksGoodLine} foot={go(s.submitting ? c.publishing : c.publish, s.handlePublishClick, undefined, s.submitting)}>
        {part(c.stEvent, 1, [[c.evKind, kind], [c.date, c.day(d.date)], [c.time, `${d.startTime} ${c.to} ${d.endTime}`], [c.where, [d.venue.trim(), d.city].filter(Boolean).join(', ')], [c.kind, d.sessionType === 'INDOOR' ? c.inStudio : c.atEvent], [c.forWhom, d.clientType === 'ORGANIZATION' ? c.company : c.person]])}
        {part(c.stWants, 2, [[c.editedPhotos, photos && d.editedPhotos ? String(d.editedPhotos) : ''], [c.shortVideos, films && d.shortVideosQty ? `${d.shortVideosQty} × ${d.shortVideosDuration}` : ''], [c.longVideos, films && d.longVideosQty ? `${d.longVideosQty}, ${c.lengthUpTo.toLowerCase()} ${d.longVideosDuration}` : ''], [c.photoBooks, d.photoBooksQty ? `${d.photoBooksQty}, ${c.say(d.photoBookSize)}, ${c.photos(d.photoBookPhotos)}` : ''], [c.photoAlbums, d.photoAlbumsQty ? `${d.photoAlbumsQty}, ${d.photoAlbumSize}, ${c.say(d.photoAlbumPrints)}` : ''], [c.wallPortraits, d.wallPortraitsQty ? `${d.wallPortraitsQty}, ${d.wallPortraitSize}, ${c.say(d.wallPortraitFrame)}` : ''], [c.onTheDay, [d.instantUpdates && c.sameDay, d.liveStream && c.liveLong, d.droneCapturing && c.drone, d.instantWishesAndMemories && c.wishesWord].filter(Boolean).join(', ')], [c.style, c.say(d.editingStyle)], [c.usage, c.say(d.usageRights)]])}
        {part(c.stBudget, 3, [[c.yourBudget, range(s.effectiveBudget.min, s.effectiveBudget.max)], [c.filesBy, `${c.say(d.digitalDeadline)} ${c.afterEvent.toLowerCase()}`], [c.printsBy, print ? (d.printProductionTime === PROPOSE && d.printProposedDate ? c.day(d.printProposedDate) : c.say(d.printProductionTime)) : ''], [c.printTo, print ? (d.printCollectionMethod === HOME && d.printDeliveryAddress.trim() ? d.printDeliveryAddress.trim() : c.say(d.printCollectionMethod)) : '']])}
      </Window>
    );
  }

  if (step === 'auth') return <Window {...base} turn={s.authStep} title={s.authStep === 'otp' ? c.codeTitle : s.authStep === 'signup' ? c.signUpTitle : c.logInTitle} line={s.authStep === 'otp' ? undefined : c.signWhyOffer}><SignIn s={s} busy={s.submitting} c={c} /></Window>;

  const told = s.result?.invited ?? 0, events = dashboardOf(s.user?.customerType), id = encodeURIComponent(s.result?.eventId ?? '');
  return (
    <Window {...base} turn="done" title={told > 0 ? c.told(told) : c.offerSaved} line={told > 0 ? c.toldLine : c.offerSavedLine}
      foot={<><button type="button" className="ln-text" onClick={() => { window.location.href = `${events}?candidates=${id}`; }}>{c.allEvents}</button><button type="button" className="ln-btn ln-btn-pink" onClick={() => { window.location.href = `${events}/${id}?candidates=1`; }}>{c.follow}</button></>}>
      <ol className="bk-next">{c.afterPost.map((x) => <li key={x}>{x}</li>)}</ol>
    </Window>
  );
}
