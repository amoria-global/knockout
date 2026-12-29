'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { inPen } from '../user/photographers/roster';
import Icon from '../explore/Icon';
import InternationalPhoneInput from '../components/phone/InternationalPhoneInput';
import PriceListImport from '../components/PriceListImport';
import { useStudioWords, type StudioWords } from './copy';
import { useStudio, type Props, type Step, type Studio as Room } from './useStudio';
import '../components/sizes.css';
import '../styles/base.css';
import '../styles/metal.css';
import '../sign/wizard.css';
import './studio.css';

/** Words with one or two of them by the pen. */
const Pen = ({ text }: { text: string }) => <>{text.split(/(\*[^*]+\*)/).map((x, i) => (x[0] === '*' ? <em key={i}>{x.slice(1, -1)}</em> : x))}</>;
const PIC: Record<string, string> = { wedding: 'wedding', portrait: 'portrait', fashion: 'fashion', product: 'product', commercial: 'commercial' };
const picOf = (name: string) => `/join/${PIC[Object.keys(PIC).find((k) => name.toLowerCase().includes(k)) ?? 'portrait']}.webp`;

/**
 * The studio. A photographer's profile is made the way they make a picture: in the dark first, under the red lamp, one tap after the other,
 * while the print of their own card comes up in the tray beside the questions. The room gets lighter with each answer, so nobody has to
 * count steps, and when the print is sent the lights go on and it hangs on the line. Leaving is always possible and loses nothing.
 */
export default function Studio(p: Props) {
  const c = useStudioWords(), s = useStudio(p), box = useRef<HTMLDivElement>(null), room = useRef<HTMLDivElement>(null), { isOpen, onClose } = p, first = inPen(p.firstName), name = inPen((p.publicName || `${p.firstName} ${p.lastName}`).trim());
  const busy = useRef(false); busy.current = s.sending;
  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement as HTMLElement | null, was = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; box.current?.focus({ preventScroll: true });
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy.current && !e.defaultPrevented) { onClose(); return; }
      if (e.key !== 'Tab' || !box.current) return;
      const all = [...box.current.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select, [tabindex="0"]')].filter((x) => x.offsetParent !== null), at = document.activeElement, a = all[0], z = all[all.length - 1];
      if (e.shiftKey && (at === a || at === box.current)) { e.preventDefault(); z?.focus(); } else if (!e.shiftKey && at === z) { e.preventDefault(); a?.focus(); }
    };
    document.addEventListener('keydown', keys);
    return () => { document.removeEventListener('keydown', keys); document.body.style.overflow = was; opener?.focus?.({ preventScroll: true }); };
  }, [isOpen, onClose]);
  // A new question begins at its top, and a screen reader hears it.
  const turn = s.sent ? 'sent' : s.step, begun = useRef(false);
  useEffect(() => { if (!begun.current) { begun.current = true; return; } room.current?.scrollTo({ top: 0 }); room.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }); }, [turn]);
  if (!isOpen) return null;

  const left = s.open.length, hello = s.at === 0 || (s.back && s.open[0] === s.step);
  return (
    <div className="ln js" ref={box} role="dialog" aria-modal="true" aria-label={c.label} tabIndex={-1} data-no-translate="" data-sent={s.sent || undefined} style={{ '--light': s.light } as React.CSSProperties}>
      <div className="js-dark" aria-hidden="true"><i /><i /></div>
      <header>
        {!s.sent && s.at > 0 ? <button type="button" className="js-round" onClick={() => s.go(s.steps[s.at - 1])} disabled={s.sending} aria-label={c.back}><Icon name="left" size={20} /></button> : <span className="js-round" />}
        <p role="status">{s.sent ? '' : left ? c.lamp(left) : c.last}<small>{s.saving === 'saving' ? c.saving : s.saving === 'saved' ? c.saved : ''}</small></p>
        {!s.sent && <button type="button" className="js-out" onClick={onClose} disabled={s.sending}>{c.close}</button>}
      </header>
      <div className="js-tray"><Print s={s} c={c} name={name} /></div>
      <div className="js-room" ref={room}>
        {!s.ready ? <div className="js-ask" role="status"><h2 tabIndex={-1}>...</h2></div> : s.sent ? <Sent c={c} s={s} p={p} first={first} /> : (
          <div className="js-ask" key={s.step}>
            {hello && s.step !== 'send' && <p className="js-hello"><b><Pen text={s.back ? c.again(first) : c.hello(first)} /></b>{s.back ? c.againLine : c.helloLine}</p>}
            {s.asked && <div className="js-asked" role="note"><b>{c.asked}</b><p>{s.asked}</p><small>{c.askedLine}</small></div>}
            <Question s={s} c={c} name={name} />
          </div>
        )}
      </div>
      {s.bad && <p className="js-bad" role="alert">{c.bad[s.bad]}{(s.bad === 'net' || s.bad === 'load') && <button type="button" onClick={() => (s.bad === 'load' ? s.load() : void s.save())}>{c.retry}</button>}</p>}
    </div>
  );
}

/** The card clients will meet, on photo paper. What is known comes up; what is not yet is only a shade on the paper. */
function Print({ s, c, name }: { s: Room; c: StudioWords; name: string }) {
  const kinds = s.names.slice(0, 3).map(c.kind).join(', '), ghost = s.names[0] ? picOf(s.names[0]) : '';
  return (
    <figure className="js-print" aria-label={c.label}>
      <span className="js-photo" data-face={s.faceUrl ? '' : undefined}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {!s.faceUrl && ghost && <img key={ghost} src={ghost} alt="" className="js-ghost" />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {s.faceUrl && <img key={s.faceUrl} src={s.faceUrl} alt="" className="js-dev" />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {s.workUrl && <img key={s.workUrl} src={s.workUrl} alt="" className="js-second" />}
      </span>
      <figcaption>
        <b key={`n${name}`}>{name}</b>
        <span key={`k${kinds}${s.place}`} data-empty={kinds || s.place ? undefined : ''}>{[kinds, s.place].filter(Boolean).join(' · ')}</span>
        <span key={`l${s.a.langs.join()}${s.a.since}`} data-empty={s.a.langs.length || s.a.since ? undefined : ''}>{[s.a.langs.map((l) => c.langNames[l] ?? l).join(', '), s.a.since && c.since(s.a.since)].filter(Boolean).join(' · ')}</span>
      </figcaption>
    </figure>
  );
}

/** One question. A single answer goes on by itself after a breath; where several fit, a button does. */
function Question({ s, c, name }: { s: Room; c: StudioWords; name: string }) {
  const [all, setAll] = useState(false), [own, setOwn] = useState(false), wait = useRef<ReturnType<typeof setTimeout>>(undefined), year = new Date().getFullYear();
  useEffect(() => () => clearTimeout(wait.current), []);
  const breathe = (ms = 520) => { clearTimeout(wait.current); wait.current = setTimeout(s.next, ms); };
  const ask = (w: string[], children: ReactNode, foot?: ReactNode) => <><h2 tabIndex={-1}><Pen text={w[0]} /></h2><p className="js-line">{w[1]}</p>{children}{foot && <footer>{foot}</footer>}</>;
  const Next = ({ label }: { label?: string }) => <button type="button" className="ln-btn ln-btn-pink" onClick={() => s.on()}>{label ?? (s.answered(s.step) ? c.next : ['years', 'prices'].includes(s.step) ? c.later : c.next)}</button>;

  switch (s.step) {
    case 'kinds': return ask(c.kinds, <div className="js-kinds" role="group" aria-label={c.label}>{s.kinds.map((k) => { const n = s.a.kinds.indexOf(k.id); return (
      <button key={k.id} type="button" aria-pressed={n >= 0} onClick={() => s.put({ kinds: n >= 0 ? s.a.kinds.filter((x) => x !== k.id) : [...s.a.kinds, k.id] })}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={picOf(k.name)} alt="" /><b>{c.kind(k.name)}</b>{n >= 0 && <i>{n + 1}</i>}
      </button>); })}{!s.kinds.length && [0, 1, 2, 3, 4].map((n) => <span key={n} className="js-hold" />)}</div>, <Next />);
    case 'place': { const known = s.cities.includes(s.a.city), list = all ? s.cities : s.cities.slice(0, 8), typing = own || (!!s.a.address && !known && !s.a.city && !s.areas.includes(s.a.address)); return ask(c.place, <>
      <div className="js-chips" role="group" aria-label={c.place[1]}>
        {list.map((x) => <button key={x} type="button" aria-pressed={s.a.city === x} onClick={() => { setOwn(false); s.put({ city: x, address: `${x} and nearby areas` }); }}>{x}</button>)}
        {!all && s.cities.length > 8 && <button type="button" data-quiet="" onClick={() => setAll(true)}>{c.more}</button>}
        <button type="button" data-quiet="" aria-pressed={typing} onClick={() => { setOwn(true); s.put({ city: '', address: '' }); }}>{c.other}</button>
      </div>
      {(typing || !s.cities.length) && <input className="js-write" autoFocus aria-label={c.placeHint} placeholder={c.placeHint} autoComplete="address-level2" data-cap="words" value={s.a.address} onChange={(e) => s.put({ city: '', address: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') s.on(); }} />}
      {known && <><h3>{c.area}</h3><div className="js-chips" role="group" aria-label={c.area}>{s.areas.map((x, i) => <button key={x} type="button" aria-pressed={s.a.address === x} onClick={() => { s.put({ address: x }); breathe(); }}>{c.areaLabels(s.a.city)[i] ?? x}</button>)}</div></>}
    </>, <Next />); }
    case 'langs': return ask(c.langs, <div className="js-chips" data-big="" role="group" aria-label={c.langs[1]}>{Object.entries(c.langNames).map(([k, v]) => <button key={k} type="button" aria-pressed={s.a.langs.includes(k)} onClick={() => s.put({ langs: s.a.langs.includes(k) ? s.a.langs.filter((x) => x !== k) : [...s.a.langs, k] })}>{v}</button>)}</div>, <Next />);
    case 'years': { const near = Array.from({ length: 11 }, (_, i) => String(year - i)), list = all ? Array.from({ length: 30 }, (_, i) => String(year - i)) : near; return ask(c.years, <div className="js-chips" data-years="" role="group" aria-label={c.years[1]}>
      {list.map((y, i) => <button key={y} type="button" aria-pressed={s.a.since === y} onClick={() => { s.put({ since: y }); breathe(); }}>{i === 0 ? c.thisYear : y}</button>)}{!all && <button type="button" data-quiet="" onClick={() => setAll(true)}>{c.earlier}</button>}
    </div>, <Next />); }
    case 'contact': return ask(c.contact, <div className="js-phone"><InternationalPhoneInput id="studio-phone" onChange={(v) => s.put({ phone: v.isValid ? v.digits : '' })} dark ariaLabel={c.contactLabel} /></div>, <Next />);
    case 'face': return ask(c.face, <Pick s={s} c={c} what="face" url={s.faceUrl} />, s.faceUrl ? <Next /> : undefined);
    case 'work': { const k = s.names[0] ? c.kind(s.names[0]) : name; return ask(c.work, <>
      <Pick s={s} c={c} what="work" url={s.workUrl} />
      {s.workUrl && <div className="js-tell"><h3>{c.workName}</h3><div className="js-chips">{c.ideas(k, s.place).map((x) => <button key={x} type="button" aria-pressed={s.a.title === x} onClick={() => s.put({ title: x })}>{x}</button>)}</div>
        <input className="js-write" aria-label={c.workName} placeholder={c.ideas(k, s.place)[0]} data-cap="start" maxLength={80} value={s.a.title} onChange={(e) => s.put({ title: e.target.value })} />
        <h3>{c.workYear}</h3><div className="js-chips">{[0, 1, 2, 3].map((n) => String(year - n)).map((y, i) => <button key={y} type="button" aria-pressed={(s.a.year || String(year)) === y} onClick={() => s.put({ year: y })}>{i === 0 ? c.thisYear : y}</button>)}</div></div>}
    </>, s.workUrl ? <Next /> : undefined); }
    case 'prices': { const reading = s.list.step > 1, n = s.drafts.length; return ask(c.prices, <>
      {s.packs > 0 && !reading && <p className="js-have">{c.pricesHave(s.packs)}</p>}
      <div className="js-paper"><PriceListImport state={s.list} onStateChange={s.setList} ensureSession={s.enter} /></div>
    </>, <>{reading ? <button type="button" className="ln-btn ln-btn-pink" onClick={s.usePrices}>{s.list.step === 3 && n ? c.pricesUse(n) : c.next}</button> : null}<button type="button" className="ln-btn js-quiet" onClick={s.next}>{s.packs && !reading ? c.next : c.pricesLater}</button></>); }
    default: return <Send s={s} c={c} name={name} />;
  }
}

/** A picture, chosen or dropped. The camera of a phone offers itself. It develops on the print beside it. */
function Pick({ s, c, what, url }: { s: Room; c: StudioWords; what: 'face' | 'work'; url: string }) {
  const input = useRef<HTMLInputElement>(null), [over, setOver] = useState(false), [fresh, setFresh] = useState(false);
  const take = (f?: File) => { if (s.picture(f, what)) { setFresh(true); setTimeout(() => setFresh(false), 2600); } };
  return (
    <div className="js-pick" data-what={what} data-over={over || undefined} data-full={url ? '' : undefined} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]); }}>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { take(e.target.files?.[0]); e.target.value = ''; }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img key={url} src={url} alt="" className="js-dev" /> : <span className="js-corners" aria-hidden="true" />}
      <div><button type="button" className={url ? 'ln-btn js-quiet' : 'ln-btn ln-btn-pink'} onClick={() => input.current?.click()}><Icon name="camera" size={20} />{url ? c.another : c.take}</button>{!url && <small className="js-mouse">{c.drop}</small>}{url && fresh && <small role="status">{c.developing}</small>}</div>
    </div>
  );
}

/** Everything in one sentence they could say themselves. Each part can be touched. */
function Send({ s, c, name }: { s: Room; c: StudioWords; name: string }) {
  const w = c.sentence, list = (x: string[]) => x.map((v, i) => (i === 0 ? v : i === x.length - 1 ? ` ${w.and} ${v}` : `, ${v}`)).join(''), kinds = list(s.names.map((n) => c.many[n] ?? c.kind(n).toLowerCase())), langs = list(s.a.langs.map((l) => c.langNames[l] ?? l));
  const T = ({ to, children }: { to: Step; children: ReactNode }) => <button type="button" onClick={() => s.go(to)} disabled={s.sending} data-empty={children ? undefined : ''}>{children || '...'}</button>;
  return (
    <>
      <h2 tabIndex={-1}><Pen text={c.send[0]} /></h2><p className="js-line">{c.send[1]}</p>
      <p className="js-say">{w.i} <b>{name}</b>. {w.shoot} <T to="kinds">{kinds}</T> {w.inn} <T to="place">{s.place}</T>. {w.speak} <T to="langs">{langs}</T>.{s.steps.includes('years') && <> {w.sinceI} <T to="years">{s.a.since}</T>.</>}</p>
      <div className="js-both">{([['face', s.faceUrl], ['work', s.workUrl]] as [Step, string][]).map(([k, url]) => <button key={k} type="button" onClick={() => s.go(k)} disabled={s.sending} aria-label={`${c.change}: ${k === 'face' ? c.looks : c.work[0].replace(/\*/g, '')}`} data-empty={url ? undefined : ''}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url ? <img src={url} alt="" /> : <Icon name="camera" size={26} />}</button>)}</div>
      <footer><button type="button" className="ln-btn ln-btn-pink" onClick={() => void s.send()} disabled={s.sending}>{s.sending ? c.going : s.open.length ? `${c.missing}: ${s.open.length}` : c.go}</button></footer>
    </>
  );
}

function Sent({ c, s, p, first }: { c: StudioWords; s: Room; p: Props; first: string }) {
  const code = p.then === 'code';
  return (
    <div className="js-ask">
      <h2 tabIndex={-1}><Pen text={c.done(first)} /></h2><p className="js-line">{c.doneLine}</p>
      {code ? <p className="js-have">{c.doneCode}</p> : <div className="js-tips"><h3>{c.doneSoon}</h3><ul>{c.doneTips.slice(s.packs + s.drafts.length > 0 ? 1 : 0).map((x) => <li key={x}>{x}</li>)}</ul></div>}
      <footer><button type="button" className="ln-btn ln-btn-pink" onClick={p.onComplete}>{code ? c.toCode : c.toDash}</button></footer>
    </div>
  );
}
