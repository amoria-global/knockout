'use client';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { FeatureId } from '@/lib/features/list';
import type { ExploreItem } from '../explore/exploreApi';
import LateFont from '../components/LateFont';
import { profileHref, work, type Card } from '../landing/cards';
import { useCalm, useSeen } from '../landing/hooks';
import { frame, WALL, type GuestId } from '../landing/wall';
import type { Words } from './words/all';

/** Something to do on each page, in place of a picture that only says so. Each one answers to a touch and to the keyboard. */
type Try = Words['try'];
export interface Real { people: Card[]; slugs: Record<string, string>; explore: ExploreItem[] }
const Desk = dynamic(() => import('../landing/Creators').then((m) => m.Desk));
const Picks = ({ label, list, now, pick }: { label: string; list: string[]; now: number; pick: (i: number) => void }) => (
  <div className="ln-chips" role="group" aria-label={label}>{list.map((x, i) => <button key={x} type="button" className="ln-chip" aria-pressed={i === now} onClick={() => pick(i)}>{x}</button>)}</div>
);

/** Real creators with their real work, one at a time, like prints lifted from a pile. */
function Book({ t, real }: { t: Try['book']; real: Real }) {
  const people = real.people.filter((p) => work(p).length > 1).slice(0, 8), [n, setN] = useState(0), p = people[n % Math.max(1, people.length)];
  if (!p) return <img className="ft-solo" src="/about/for-pro.webp" alt="" width={760} height={980} />;
  const [one, two, three] = work(p);
  return (
    <div className="fb" key={p.id}>
      {[three, two, one].map((u, i) => u && <span key={u} className="fb-print" data-i={i}><Image src={u} alt="" fill sizes="(max-width: 899px) 80vw, 460px" priority={i === 2} /></span>)}
      <p className="fb-who"><b>{p.name}</b><span>{[p.city, p.startingPrice && p.startingPrice >= 10 ? `${t.from} ${p.currency ?? 'RWF'} ${p.startingPrice.toLocaleString('en-US')}` : ''].filter(Boolean).join(', ')}</span></p>
      <div className="ln-acts"><a className="ln-btn ln-btn-2 ln-btn-navy" href={profileHref(p.id, real.slugs)}>{t.see}</a>{people.length > 1 && <button type="button" className="ln-btn ln-btn-2 ln-btn-line" onClick={() => setN(n + 1)}>{t.next}</button>}</div>
    </div>
  );
}

/** The same show behind three different doors. */
function Live({ t }: { t: Try['live'] }) {
  const [way, setWay] = useState(1), film = useRef<HTMLVideoElement>(null), seen = useSeen(film), calm = useCalm(), [, pass, line] = t.ways[way];
  useEffect(() => { const v = film.current; if (!v) return; if (seen && !calm) void v.play().catch(() => {}); else v.pause(); }, [seen, calm]);
  return (
    <div className="fl">
      <div className="fl-tv"><video ref={film} src="/landing/tv-concert.mp4" poster="/landing/tv-concert.webp" muted loop playsInline preload="none" aria-hidden="true" /></div>
      <div className="fl-pass" data-way={way} key={way}><i aria-hidden="true" /><b>{pass}</b><span>{line}</span></div>
      <Picks label={t.pick} list={t.ways.map((x) => x[0])} now={way} pick={setWay} />
    </div>
  );
}

const GUESTS: GuestId[] = ['dancer', 'graduate', 'singer'];
const SHEET = [...GUESTS.flatMap((g) => WALL.filter((f) => f.who === g).slice(0, 4)), ...WALL.filter((f) => !f.who).slice(0, 8)].map((f, i) => ({ f, k: (i * 7) % 20 })).sort((a, b) => a.k - b.k).map((x) => x.f);
function Find({ t }: { t: Try['find'] }) {
  const [who, setWho] = useState(1), mine = SHEET.filter((f) => f.who === GUESTS[who]).length;
  return (
    <div className="ff">
      <div className="ff-faces" role="group" aria-label={t.pick}>{GUESTS.map((g, i) => <button key={g} type="button" className="ck-keep-radius" aria-pressed={i === who} onClick={() => setWho(i)}><img src={`/landing/face-${g}.webp`} alt="" width={120} height={120} />{t.guests[i]}</button>)}</div>
      <ul className="ff-wall">{SHEET.map((f, i) => <li key={f.id} data-me={f.who === GUESTS[who] || undefined} style={{ '--i': i } as CSSProperties}><img src={frame(f.id)} alt="" width={330} height={440} loading="lazy" decoding="async" /></li>)}</ul>
      <p role="status"><b>{t.line(mine)}</b> <span>{t.note}</span></p>
    </div>
  );
}

function Sell({ t, real }: { t: Try['sell']; real: Real }) {
  const [price, setPrice] = useState(5000), [swing, setSwing] = useState(0), shown = real.explore;
  return (
    <div className="fy">
      <div className="fy-print"><img src="/about/dance.webp" alt="" width={1920} height={1200} /><span className="fy-tag" key={swing % 2} style={{ '--w': `${4 + (price / 50000) * 12}deg` } as CSSProperties}><i aria-hidden="true" /><b>RWF {price.toLocaleString('en-US')}</b></span></div>
      <label><b>{t.label}</b><input type="range" min={500} max={50000} step={500} value={price} aria-valuetext={`RWF ${price.toLocaleString('en-US')}`} onChange={(e) => { setPrice(+e.target.value); setSwing(swing + 1); }} style={{ '--p': `${((price - 500) / 49500) * 100}%` } as CSSProperties} /><span>{t.line}</span></label>
      {shown.length > 2 && <div className="fy-real"><b>{t.real}</b><ul>{shown.map((x) => <li key={x.id}><a href={`/explore/${encodeURIComponent(x.id)}`} aria-label={x.title ?? x.categoryLabel ?? t.real}><Image src={x.thumbnailUrl!} alt="" fill sizes="160px" /></a></li>)}</ul></div>}
    </div>
  );
}

/** A book whose pages turn. Four sheets, a photo on each side. */
const PAGES = ['0366', '0156', '0145', '0376', '0194', '0447', '0320', '0340'], LOOKS = ['leather', 'magazine', 'instant'];
function Memory({ t }: { t: Try['memory'] }) {
  const [open, setOpen] = useState(1), [look, setLook] = useState(0), sheets = PAGES.length / 2;
  const side = (k: number) => <figure>{k === 0 ? <figcaption>{t.cover}</figcaption> : null}<img src={frame(PAGES[k])} alt="" width={330} height={440} decoding="async" /></figure>;
  return (
    <div className="fm" data-look={LOOKS[look]}>
      <div className="fm-book" data-at={open === 0 ? 'shut' : open === sheets ? 'end' : 'open'}>
        {Array.from({ length: sheets }, (_, i) => (
          <div key={i} className="fm-sheet" data-turned={i < open || undefined} style={{ zIndex: i < open ? i + 1 : sheets - i, '--i': i } as CSSProperties} onClick={() => setOpen(i < open ? i : i + 1)}><div>{side(i * 2)}</div><div>{side(i * 2 + 1)}</div></div>
        ))}
      </div>
      <div className="fm-bar">
        <button type="button" className="ln-btn ln-btn-2 ln-btn-line" disabled={open === 0} onClick={() => setOpen(open - 1)}>{t.prev}</button>
        <button type="button" className="ln-btn ln-btn-2 ln-btn-navy" disabled={open === sheets} onClick={() => setOpen(open + 1)}>{t.next}</button>
      </div>
      <Picks label={t.pick} list={t.styles} now={look} pick={setLook} />
    </div>
  );
}

const PARTY = ['wedding', 'birthday', 'conference'];
function Wishes({ t }: { t: Try['wishes'] }) {
  const [kind, setKind] = useState(0), [text, setText] = useState(''), [name, setName] = useState('');
  return (
    <div className="fw">
      <LateFont href="https://fonts.googleapis.com/css2?family=Dancing+Script:wght@600&display=swap" />
      <Picks label={t.pick} list={t.kinds} now={kind} pick={setKind} />
      <div className="fw-card" data-kind={PARTY[kind]} key={kind}><i aria-hidden="true" /><p>{text.trim() || t.sample[kind]}</p><b>{name.trim() || t.who}</b></div>
      <div className="fw-ask">
        <label><span>{t.write}</span><textarea rows={2} maxLength={120} value={text} placeholder={t.sample[kind]} onChange={(e) => setText(e.target.value)} /></label>
        <label><span>{t.name}</span><input type="text" maxLength={30} value={name} placeholder={t.who} autoComplete="off" onChange={(e) => setName(e.target.value)} /></label>
      </div>
    </div>
  );
}

/** One room at four moments. The light tells the time. */
function Events({ t }: { t: Try['events'] }) {
  const [now, setNow] = useState(2), [, head, line] = t.at[now];
  return (
    <div className="fe" data-now={now}>
      <div className="fe-room"><img src="/about/for-host.webp" alt="" width={760} height={980} /><img src="/landing/hero-wide.webp" alt="" width={1920} height={1080} data-show={now === 2 || undefined} /><i aria-hidden="true" /><p key={now} role="status"><b>{head}</b><span>{line}</span></p></div>
      <Picks label={t.pick} list={t.at.map((x) => x[0])} now={now} pick={setNow} />
    </div>
  );
}

export default function TryIt({ id, t, real }: { id: FeatureId; t: Try; real: Real }) {
  switch (id) {
    case 'book': return <Book t={t.book} real={real} />;
    case 'live': return <Live t={t.live} />;
    case 'find': return <Find t={t.find} />;
    case 'sell': return <Sell t={t.sell} real={real} />;
    case 'memory': return <Memory t={t.memory} />;
    case 'wishes': return <Wishes t={t.wishes} />;
    case 'events': return <Events t={t.events} />;
    default: return <Desk />;
  }
}
