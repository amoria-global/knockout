'use client';
import { useRef, useState, type KeyboardEvent } from 'react';
import { useCopy } from './copy';
import Notes from './Notes';
import Title from './Title';
import { useSeen } from './hooks';
import { Laptop } from './Screens';
import { frame } from './wall';

const TABS = ['bookings', 'albums', 'sales', 'live', 'payouts'] as const;
type Tab = (typeof TABS)[number];
const SOLD = [6, 9, 4, 12, 18, 31, 24];
const ALBUM = ['g1', '0145', 's2', 'p1', '0366', 'b3', 'c3', 'g4'];

/** A dashboard drawn in code with sample figures, and said to be so; every button in it answers. */
export function Desk({ className = '' }: { className?: string }) {
  const c = useCopy();
  const page = useRef<HTMLDivElement>(null);
  const turned = useSeen(page, { threshold: 0.25, once: true });
  const [tab, setTab] = useState<Tab>('bookings');
  const [done, setDone] = useState<Partial<Record<Tab, boolean>>>({});
  const [day, setDay] = useState(5);
  const flip = (t: Tab) => setDone((d) => ({ ...d, [t]: !d[t] }));
  const k = c.creators;

  const keys = (e: KeyboardEvent) => {
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!by) return;
    const to = TABS[(TABS.indexOf(tab) + by + TABS.length) % TABS.length];
    setTab(to);
    document.getElementById(`ln-tab-${to}`)?.focus();
  };

  return (
    <div ref={page} className={`${className} ln-page-hold`}>
      <Laptop className="ln-page"><div className="ln-dash" data-turned={turned || undefined}>
        <div className="ln-tabs" role="tablist" aria-label={k.example} onKeyDown={keys}>
          {TABS.map((t) => (
            <button key={t} id={`ln-tab-${t}`} type="button" role="tab" aria-selected={tab === t} aria-controls="ln-panel" tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)}>{k.tabs[t]}</button>
          ))}
        </div>
        <div id="ln-panel" className="ln-panel" role="tabpanel" aria-labelledby={`ln-tab-${tab}`} key={tab}>
          {tab === 'bookings' && (
            <>
              <h3>{k.bookings.title}</h3>
              <ul className="ln-rows">
                {k.bookings.rows.map(([d, what, long, state], i) => (
                  <li key={d}>
                    <b>{d}</b><span>{what}<small>{long}</small></span>
                    {i === 2 && !done.bookings
                      ? <button type="button" className="ln-btn ln-btn-navy ln-btn-2" onClick={() => flip('bookings')}>{k.bookings.accept}</button>
                      : <em data-new={i === 2 || undefined}>{i === 2 ? k.bookings.accepted : state}</em>}
                  </li>
                ))}
              </ul>
            </>
          )}
          {tab === 'albums' && (
            <>
              <h3>{k.albums.title}</h3>
              <div className="ln-album" data-sent={done.albums || undefined}>
                {ALBUM.map((id) => <img key={id} src={frame(id)} alt="" width={330} height={440} loading="lazy" decoding="async" />)}
              </div>
              <div className="ln-panel-end"><p role="status">{done.albums ? k.albums.done : k.albums.state}</p>
                {!done.albums && <button type="button" className="ln-btn ln-btn-navy ln-btn-2" onClick={() => flip('albums')}>{k.albums.deliver}</button>}</div>
            </>
          )}
          {tab === 'sales' && (
            <>
              <h3>{k.sales.title}</h3>
              <p className="ln-big">{SOLD[day]} <small>{k.sales.unit}</small></p>
              <div className="ln-bars ck-keep-radius">
                {SOLD.map((n, i) => (
                  <button key={i} type="button" aria-pressed={day === i} aria-label={`${k.sales.days[i]}: ${n} ${k.sales.unit}`} onMouseEnter={() => setDay(i)} onFocus={() => setDay(i)} onClick={() => setDay(i)}>
                    <i style={{ height: `${(n / 31) * 100}%` }} /><span>{k.sales.days[i]}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          {tab === 'live' && (
            <>
              <h3>{k.live.title}</h3>
              <div className="ln-cam" data-on={done.live || undefined}>
                <img src="/landing/ev-concert.webp" alt="" loading="lazy" decoding="async" />
                <span role="status">{done.live ? k.live.live : k.live.ready}</span>
              </div>
              <div className="ln-panel-end"><button type="button" className={`ln-btn ln-btn-2 ${done.live ? 'ln-btn-line' : 'ln-btn-pink'}`} onClick={() => flip('live')}>{done.live ? k.live.off : k.live.on}</button></div>
            </>
          )}
          {tab === 'payouts' && (
            <>
              <h3>{k.payouts.title}</h3>
              <p className="ln-big">RWF 240,000</p>
              <div className="ln-split" aria-hidden="true"><i /><i /></div>
              <p className="ln-held">{k.payouts.held}: <b>RWF 120,000</b></p>
              <div className="ln-panel-end">{done.payouts ? <p role="status">{k.payouts.sent}</p> : <button type="button" className="ln-btn ln-btn-navy ln-btn-2" onClick={() => flip('payouts')}>{k.payouts.to}</button>}</div>
            </>
          )}
        </div>
      </div></Laptop>
      <p className="ln-fine">{k.example}</p>
    </div>
  );
}

/** The photographer's side. */
export default function Creators() {
  const k = useCopy().creators;
  return (
    <section id="creators" className="ln-make ln-dots" aria-labelledby="ln-make-title">
      <div className="ln-in ln-make-top">
        <Title id="ln-make-title" text={k.title} />
        <div>
          <p>{k.line}</p>
          <a className="ln-btn ln-btn-navy" href="/user/auth/signup?userType=Photographer">{k.cta}</a>
        </div>
      </div>
      <Desk className="ln-in" />
      <Notes className="ln-in" list={k.notes} />
      <p className="ln-in ln-after"><a href="/explore">{k.sample}</a> <a href="/explore/license">{k.rights}</a></p>
    </section>
  );
}
