'use client';
import dynamic from 'next/dynamic';
import { useMemo, useState } from 'react';
import { THEME_SCRIPT, useThemedPage } from '@/lib/theme/theme';
import Dialog from '../components/Dialog';
import GroupPass from '../components/payments/GroupPass';
import Navbar from '../components/navbar';
import RegionBlockedNotice from '../components/RegionBlockedNotice';
import Icon from '../explore/Icon';
import Title from '../landing/Title';
import { useLanguage } from '../providers/LanguageProvider';
import { sized } from '../user/photographers/crop';
import { useEventsCopy } from './copy';
import { useEventCopy } from './eventCopy';
import { clockIn, dayIn, placeOf } from './facts';
import { usePassCopy } from './passCopy';
import Stage from './Stage';
import { usePass } from './usePass';
import '../components/sizes.css';
import '../styles/base.css';
import './list.css';
import './event.css';
import './pass.css';

const Footer = dynamic(() => import('../components/footer'));
const Pay = dynamic(() => import('../components/XentriPayModal'), { ssr: false });
/** The rows of the hall from the wall to the back, and in which order the seats fill: the front row first, from its middle outwards. */
const ROWS = [9, 11, 13], MIDDLE = (n: number) => Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(a - (n - 1) / 2) - Math.abs(b - (n - 1) / 2));

/** Taking a pass: the hall with its free seats on one side, the ticket that writes itself on the other. */
export default function Pass({ id }: { id: string | null }) {
  useThemedPage();
  const c = usePassCopy(), w = useEventsCopy().c, one = useEventCopy(), { locale } = useLanguage(), s = usePass(id, c), e = s.e, [mail, setMail] = useState('');
  const turn = useMemo(() => { let t = 0; return ROWS.map((n) => { const at: number[] = []; MIDDLE(n).forEach((i) => { at[i] = ++t; }); return at; }); }, []);
  const money = (n: number) => `${s.currency} ${n.toLocaleString('en-US')}`;
  const shell = (inside: React.ReactNode) => <><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /><Navbar themed /><main className="ln ev oe pa" data-no-translate="">{inside}</main><Footer /></>;

  if (s.block) return shell(<RegionBlockedNotice block={s.block} onRetry={() => window.location.reload()} />);
  if (!e || !s.ready) {
    const f = s.failure;
    return shell(<Stage shows={e ? [{ id: e.id, title: e.title, photo: e.eventPhoto || null }] : []}>{f ? <><h1>{one.miss[f][0]}</h1><p className="ev-line">{one.miss[f][1]}</p><div className="ln-acts oe-miss">{f !== 'not-found' && <button type="button" className="ln-btn ln-btn-pink" onClick={s.retry}>{one.retry}</button>}<a className="ln-btn ev-glass" href="/user/events">{one.back}</a></div></> : <p className="ev-line oe-wait" role="status">{w.looking}</p>}</Stage>);
  }
  const over = s.people - ROWS.reduce((a, b) => a + b, 0);

  return shell(
    <>
      <section className="fr pa-hall" data-moving="">
        <div className="fr-air" aria-hidden="true">{e.eventPhoto && <img src={sized(e.eventPhoto, 128)} alt="" data-on="" />}<i /><i /><i /><i /><i /></div>
        <div className="ln-in pa-in">
          <div className="pa-room">
            <a className="oe-back" href={s.page}><Icon name="left" size={18} />{c.back}</a>
            <h1><Words text={c.title} /></h1>
            <div className="fr-wall pa-wall">{e.eventPhoto && <span className="fr-pic" data-on=""><img src={sized(e.eventPhoto, 640)} alt="" aria-hidden="true" /><img src={sized(e.eventPhoto, 1200)} alt="" /></span>}<i className="fr-leds" aria-hidden="true" />{s.live && <div className="fr-over"><div className="ev-on"><b className="ev-live">{w.state.LIVE}</b></div></div>}</div>
            {/* The seats can be touched, but the two buttons under them do the same and are what the keyboard and screen readers use. */}
            <div className="pa-seats" aria-hidden="true">
              {turn.map((row, r) => <div key={r} style={{ '--n': row.length } as React.CSSProperties}>{row.map((t) => <i key={t} data-on={t <= s.people || undefined} style={{ transitionDelay: `${(t % 6) * 26}ms` }} onClick={() => s.setPeople(t === s.people && t > 1 ? t - 1 : t)} />)}</div>)}
              {over > 0 && <b>+{over}</b>}
            </div>
            <div className="pa-count" role="group" aria-label={c.how}>
              <button type="button" className="ck-keep-radius" aria-label={c.less} disabled={s.people < 2} onClick={() => s.setPeople(s.people - 1)}>-</button>
              <label><input inputMode="numeric" value={s.people} aria-label={c.how} onChange={(x) => s.setPeople(Number(x.target.value.replace(/\D/g, '')))} onFocus={(x) => x.target.select()} /><span aria-live="polite">{s.people === 1 ? c.only : c.of(s.people)}</span></label>
              <button type="button" className="ck-keep-radius" aria-label={c.more} onClick={() => s.setPeople(s.people + 1)}>+</button>
            </div>
          </div>

          <form className="oe-ticket pa-ticket" noValidate onSubmit={(x) => { x.preventDefault(); const f = new FormData(x.currentTarget); void s.start(String(f.get('name') ?? '').trim(), String(f.get('mail') ?? '').trim().toLowerCase()); }}>
            <div className="oe-t-top"><h2>{e.title}</h2><p>{[dayIn(e.eventDate, locale, { weekday: 'long', day: 'numeric', month: 'long' }), clockIn(e.startTime, locale), placeOf(e.location)].filter(Boolean).join(' · ')}</p></div>
            <div className="oe-t-low">
              <dl className="pa-sum">
                <div><dt>{c.of(s.people)}</dt><dd>{money(s.each * s.people)}</dd></div>
                {s.saved > 0 && <div data-good=""><dt>{c.saved('').trim().replace(/\s{2,}/g, ' ')}</dt><dd>- {money(s.saved)}</dd></div>}
                <div data-sum=""><dt>{c.total}</dt><dd key={s.amount}>{money(s.amount)}</dd></div>
              </dl>
              <p className="ln-fine">{s.off > 0 && s.people === 1 ? c.off(s.off) : s.people > 1 ? `${c.one(money(Math.round(s.amount / s.people)))}. ${c.each}` : ''}</p>
              {s.guest && <>
                <label className="fld">{c.name}<input name="name" autoComplete="name" autoCapitalize="words" aria-invalid={s.wrong === c.needName || undefined} onChange={() => s.setWrong('')} /></label>
                <label className="fld">{c.mail}<input name="mail" type="email" autoComplete="email" autoCapitalize="none" aria-invalid={s.wrong === c.badMail || undefined} onChange={() => s.setWrong('')} /><small>{c.mailWhy}</small></label>
              </>}
              {s.note && !s.open && <p className="ln-fine" role="status">{s.note}</p>}
              {s.wrong && !s.open && <p className="wrong" role="alert">{s.wrong}</p>}
              <button type="submit" className="ln-btn ln-btn-pink oe-wide pa-go" disabled={s.busy}>{s.busy ? c.going : c.pay(money(s.amount))}</button>
              <p className="ln-fine">{c.safe}</p>
            </div>
          </form>
        </div>
      </section>

      {s.paying && (
        <Pay
          isOpen onClose={s.stop} onSuccess={(r) => void s.paid(r)} amount={s.amount} currencyCode={s.currency} currencyId={s.currencyId} paymentType="streaming" eventId={e.id}
          viewerId={s.guest ? s.viewer || undefined : undefined} viewerCount={s.people > 1 ? s.people : undefined} donationAmount={s.gift > 0 ? s.gift : undefined} showDonationPrompt onDonationAmountChange={s.setGift}
          title={c.payTitle(e.title)} subtitle={`${c.group(s.people)} · ${money(s.amount)}`} darkMode
          // The limit to certain places is for reserving. Once an event is live, whoever has paid may come in from anywhere.
          skipEventGeoCheck={s.live}
        />
      )}
      {s.open === 'taken' && <Dialog labelledBy="pa-w" onClose={() => { s.setOpen(null); s.setWrong(''); }} busy={s.busy} closeLabel={c.taken.close}><Title id="pa-w" text={c.taken.title} /><p>{c.taken.line}</p>{s.wrong && <p className="wrong" role="alert">{s.wrong}</p>}<div className="dg-acts"><button type="button" className="ln-btn ln-btn-pink" disabled={s.busy} onClick={s.again}>{s.busy ? c.going : c.taken.retry}</button></div></Dialog>}
      {s.open === 'code' && s.due && <Dialog labelledBy="pa-w" onClose={() => { s.setOpen(null); s.setWrong(''); }} busy={s.busy} closeLabel={c.taken.close}><Title id="pa-w" text={c.code.title} /><p>{c.code.line}</p>{s.wrong && <p className="wrong" role="alert">{s.wrong}</p>}<p className="ln-fine oe-mail">{c.code.ref}: {s.due.refid}</p><div className="dg-acts"><button type="button" className="ln-btn ln-btn-pink" disabled={s.busy} onClick={s.askCode}>{s.busy ? c.going : c.code.go}</button></div></Dialog>}
      {s.open === 'group' && s.group && (
        <GroupPass event={e.title} code={s.group.code} people={s.group.people} paid={money(Math.round(s.each * (1 - s.off / 100) * s.group.people))} until={s.group.until} refid={s.group.refid} left={s.group.left} email={mail} onEmail={(v) => { setMail(v); s.setWrong(''); }} busy={s.busy} error={s.wrong} note={s.note ? one.invited(s.note) : ''} invited={s.group.invited}
          onInvite={() => { void s.invite(mail.trim().toLowerCase()).then((ok) => { if (ok) setMail(''); }); }} live={s.live} onClose={() => { s.setOpen(null); s.setWrong(''); }} onGo={s.enter} />
      )}
    </>,
  );
}
const Words = ({ text }: { text: string }) => <>{text.split(/(\*[^*]+\*)/).map((x, i) => (x[0] === '*' ? <em key={i} className="ln-ink ev-ink">{x.slice(1, -1)}</em> : x))}</>;
