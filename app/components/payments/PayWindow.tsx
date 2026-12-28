'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { findCountry } from '@/lib/payments/supportedCountries';
import InternationalPhoneInput, { type PhoneValue } from '../phone/InternationalPhoneInput';
import { CountryPicker } from './CountryPicker';
import { Flag } from './Flag';
import { PaymentMethodChooser, type ChooserMethod } from './PaymentMethodChooser';
import { pickerOpen } from '../../booking/openPicker';
import { usePayCopy } from './payCopy';
import '../sizes.css';
import '../../styles/base.css';
import './pay.css';

export type PayFace = 'checking' | 'region' | 'method' | 'processing' | 'success' | 'declined' | 'unknown';

const SEE_IN = ['RWF', 'USD', 'EUR', 'KES', 'UGX', 'TZS'];
const Drawing = ({ d, size = 22 }: { d: string; size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const LOCK = 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3', PHONE = 'M7 2.5h10v19H7zM11 18.5h2', CARD = 'M3 5.5h18v13H3zM3 10h18M6.5 15h4', TICK = 'm5 12.5 4.5 4.5L19 7.5', CROSS = 'M6 6l12 12M18 6 6 18';

/**
 * The payment window: a ticket. On the stub stands what is paid; on the other side of the tear, how. It draws and nothing else: every
 * decision about money is made in XentriPayModal, and each of its ends has its own face here. docs/PAYMENTS.md.
 */
export default function PayWindow(p: {
  face: PayFace; night: boolean; title: string; subtitle?: string; /** The figure as the person reads it, and the lines under it. */ money: string; parts: { label: string; money: string }[]; listedNote: string | null; currency: string; onCurrency: (c: string) => void; held: boolean;
  country: string | null; onCountry: (iso2: string) => void; picking: boolean; setPicking: (on: boolean) => void; momoMissing: boolean; methods: ChooserMethod[]; method: string | null; onMethod: (id: string) => void; onPhone: (v: PhoneValue | null) => void; phoneEnd: string;
  geo: { blocked: boolean; cardOnly: boolean; message?: string; country?: string }; where?: string; error: string | null; ready: boolean; loading: boolean; asksMore: boolean; onPay: () => void; onRetry: () => void; onClose: () => void; refid: string | null; cardUrl: string | null; children?: ReactNode;
}) {
  const c = usePayCopy(), box = useRef<HTMLDivElement>(null), card = p.method === 'card', here = findCountry(p.country ?? ''), /** While the answer is awaited, and when the money has just arrived, the window goes by itself. */ still = p.face === 'processing' || p.face === 'success';
  const latest = useRef({ close: p.onClose, still });
  useEffect(() => { latest.current = { close: p.onClose, still }; });
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    const keys = (e: KeyboardEvent) => {
      const el = box.current;
      if (!el || e.defaultPrevented || pickerOpen() || el.parentElement?.querySelector('[data-over]')) return;
      if (e.key === 'Escape') { if (!latest.current.still) { e.preventDefault(); latest.current.close(); } return; }
      if (e.key !== 'Tab') return;
      const all = [...el.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select, [tabindex="0"]')].filter((x) => x.offsetParent !== null), at = document.activeElement, first = all[0], last = all[all.length - 1];
      if (!first) { e.preventDefault(); return; }
      if (e.shiftKey && (at === first || at === el)) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', keys, true);
    return () => { document.removeEventListener('keydown', keys, true); opener?.focus?.({ preventScroll: true }); };
  }, []);
  const room = useRef<HTMLDivElement>(null), before = useRef(p.face);
  useEffect(() => { if (before.current === p.face) return; before.current = p.face; room.current?.scrollTo?.({ top: 0 }); room.current?.querySelector<HTMLElement>('h3')?.focus({ preventScroll: true }); }, [p.face]);

  let body: ReactNode;
  if (p.face === 'checking') body = <div className="pay-say" role="status"><i className="pay-wait" aria-hidden="true" /><p>{c.checking}</p></div>;
  else if (p.face === 'region') {
    body = <div className="pay-say"><h3 tabIndex={-1}>{c.region}</h3><p>{c.regionLine}</p>{p.where && <p className="pay-soft">{c.seen(p.where)}</p>}<div className="pay-acts"><button type="button" className="ln-btn ln-btn-line" onClick={p.onClose}>{c.close}</button><a className="ln-btn ln-btn-navy" href="/user/events">{c.otherEvents}</a></div></div>;
  } else if (p.face === 'processing') {
    body = (
      <div className="pay-say" role="status">
        <span className="pay-sign" data-kind="wait"><Drawing d={card ? CARD : PHONE} size={38} /></span>
        <h3 tabIndex={-1}>{card ? c.onCard : c.onPhone}</h3><p>{card ? c.onCardLine : c.onPhoneLine(p.phoneEnd)}</p>
        {card ? p.cardUrl && <a className="ln-btn ln-btn-line" href={p.cardUrl} target="_blank" rel="noopener noreferrer">{c.reopen}</a> : <p className="pay-tip"><b>{c.noPrompt}</b> {c.noPromptLine(p.money)}{p.listedNote ? ` ${p.listedNote}` : ''}</p>}
        <p className="pay-soft">{c.waiting}<span className="pay-dots" aria-hidden="true"><i /><i /><i /></span>{p.refid && <><br />{c.ref} {p.refid}</>}</p>
      </div>
    );
  } else if (p.face === 'success') {
    body = <div className="pay-say" role="status"><span className="pay-sign" data-kind="good"><Drawing d={TICK} size={42} /></span><h3 tabIndex={-1}>{c.thanks}</h3><p>{c.paidLine(p.money)}</p>{p.refid && <p className="pay-soft">{c.ref} {p.refid}</p>}</div>;
  } else if (p.face === 'declined') {
    // The provider said no, so no money moved and paying again is safe.
    body = <div className="pay-say" role="alert"><span className="pay-sign" data-kind="bad"><Drawing d={CROSS} size={36} /></span><h3 tabIndex={-1}>{c.declined}</h3><p>{c.declinedLine}</p>{p.error && !/reported this payment as failed/.test(p.error) && <p className="pay-soft">{p.error}</p>}<div className="pay-acts"><button type="button" className="ln-btn ln-btn-line" onClick={p.onClose}>{c.close}</button><button type="button" className="ln-btn ln-btn-pink" onClick={p.onRetry}>{c.again}</button></div></div>;
  } else if (p.face === 'unknown') {
    // The money may have left the account. No way to pay again is offered here, on purpose (docs/PAYMENTS.md, rule 2).
    body = <div className="pay-say" role="alert"><span className="pay-sign" data-kind="open">?</span><h3 tabIndex={-1}>{c.unsureEnd}</h3><p>{c.unsureEndLine}</p><div className="pay-tip"><b>{c.first}</b><ol>{c.firstSteps.map((x) => <li key={x}>{x}</li>)}</ol></div>{p.refid && <p className="pay-soft">{c.ref} {p.refid}</p>}<div className="pay-acts"><button type="button" className="ln-btn ln-btn-navy" onClick={p.onClose}>{c.look}</button></div></div>;
  } else if (p.picking) {
    body = <><button type="button" className="ln-text" onClick={() => p.setPicking(false)}>{c.back}</button><CountryPicker value={p.country} dark={p.night} onChange={(iso2) => { p.onCountry(iso2); p.setPicking(false); }} title={c.pickCountry} hint={c.countryHint} /></>;
  } else {
    body = (
      <form onSubmit={(e) => { e.preventDefault(); if (p.ready && !p.loading) p.onPay(); }}>
        <h3 tabIndex={-1}>{c.how}</h3>
        <p className="pay-from"><Flag iso2={here?.iso2} /><span>{here ? <>{c.from} <b>{here.name}</b></> : p.country ?? ''}</span><button type="button" className="ln-text" onClick={() => p.setPicking(true)}>{here ? c.change : c.pickCountry}</button></p>
        {p.geo.blocked && <p className="pay-bad" role="alert"><b>{c.blocked}.</b> {p.geo.message || c.blockedLine}{p.geo.country ? ` ${c.seen(p.geo.country)}` : ''}</p>}
        {!p.geo.blocked && p.geo.cardOnly && <p className="pay-tip">{c.regionCard}</p>}
        <PaymentMethodChooser tone={p.night ? 'dark' : 'light'} selectedId={p.method} onSelect={p.onMethod} methods={p.methods} />
        {p.momoMissing && <p className="pay-soft">{p.country ? c.noMomo(here?.name ?? p.country) : c.unsure}</p>}
        {p.method && !card && <div className="pay-phone"><b>{c.number}</b><InternationalPhoneInput defaultIso2={p.country} onChange={p.onPhone} disabled={p.loading} dark={p.night} ariaLabel={c.number} /><p className="pay-soft">{c.numberNote}</p></div>}
        {card && <p className="pay-soft">{c.cardNote}</p>}
        {p.error && <p className="pay-bad" role="alert">{p.error}</p>}
        <button type="submit" className="ln-btn ln-btn-pink pay-go" disabled={!p.ready || p.loading}>{p.loading ? c.starting : p.asksMore ? c.goOn(p.money) : card ? c.toCard(p.money) : c.pay(p.money)}</button>
      </form>
    );
  }

  return (
    <div className="ln pay" data-night={p.night || undefined} data-no-translate="" onMouseDown={(e) => { if (e.target === e.currentTarget && !still) p.onClose(); }}>
      <div ref={box} className="pay-ticket" role="dialog" aria-modal="true" aria-label={p.title} tabIndex={-1} data-face={p.face}>
        <aside className="pay-stub">
          <h2>{p.title}</h2>{p.subtitle && <p>{p.subtitle}</p>}
          <div className="pay-sum"><span>{c.toPay}</span><strong key={p.money}>{p.money}</strong></div>
          {p.parts.length > 1 && <dl>{p.parts.map((x) => <div key={x.label}><dt>{x.label}</dt><dd>{x.money}</dd></div>)}</dl>}
          {p.face === 'method' && <label>{c.seeIn}<select data-money="" value={p.currency} onChange={(e) => p.onCurrency(e.target.value)}>{[...new Set([...SEE_IN, p.currency])].map((x) => <option key={x} value={x}>{x}</option>)}</select></label>}
          {p.listedNote && p.face !== 'success' ? <p data-testid="listed-price" className="pay-listed">{p.listedNote}</p> : null}
          <p className="pay-held"><Drawing d={LOCK} size={20} /><span>{p.held ? <><b>{c.heldTitle}</b> {c.held}</> : c.sealed}</span></p>
          {p.face === 'success' && <span className="pay-stamp" aria-hidden="true">{c.paid}</span>}
        </aside>
        <div ref={room} className="pay-room"><div className="pay-ask" key={p.picking ? 'pick' : p.face}>{body}</div></div>
        {!still && p.face !== 'region' && <button type="button" className="pay-x" onClick={p.onClose} aria-label={c.close}><Drawing d={CROSS} size={20} /></button>}
      </div>
      {p.children}
    </div>
  );
}
