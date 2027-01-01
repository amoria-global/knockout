'use client';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { TOPICS } from '@/lib/help/paths';
import { localPath } from '@/lib/i18n/paths';
import { THEME_SCRIPT, useThemedPage } from '@/lib/theme/theme';
import Navbar from '../components/navbar';
import { useL } from '../features/words/use';
import { keepNote } from '../hall/note';
import { useCalm, useSeen } from '../landing/hooks';
import Title from '../landing/Title';
import { ANSWERS, type Answer } from './answers';
import Ask from './Ask';
import { HELP_COPY } from './copy';
import type { Lights } from './lights';
import { search } from './search';
import { useTeam } from './team';
import { SHOW, shownAt, whereTo } from './where';
import '../components/sizes.css';
import '../styles/base.css';
import './help.css';

const Footer = dynamic(() => import('../components/footer'));
/** The questions that float in the picture, and how far each stands from the lens. Two that stand equally far come into focus together. */
const FIELD: [string, number][] = [['cancel', 2], ['find-photos', 0], ['withdraw', 3], ['watch', 1], ['code', 1], ['paid-nothing', 0], ['after-booking', 2], ['asks-code', 3], ['no-photos', 2], ['become', 3], ['refund', 0], ['stutter', 1]];

export default function Center() {
  useThemedPage();
  const l = useL(), c = HELP_COPY[l], calm = useCalm(), { answers, vote } = useTeam(ANSWERS[l]);
  const [typed, setTyped] = useState(''), [open, setOpen] = useState<string | null>(null), [aim, setAim] = useState(1), [said, setSaid] = useState<'yes' | 'no' | null>(null);
  const box = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), lights = useRef<Lights | null>(null), sharp = useRef(.12), seen = useSeen(box), held = useRef(false), card = useRef<HTMLDivElement>(null), field = useRef<HTMLUListElement>(null), input = useRef<HTMLInputElement>(null), from = useRef<HTMLElement | null>(null), [mark, setMark] = useState<CSSProperties>({});
  const found = useMemo(() => search(answers, typed), [answers, typed]), busy = typed.trim().length > 1, now = open ? answers.find((a) => a.id === open) : undefined;

  useEffect(() => {
    let gone = false; const el = canvas.current!, isDay = () => document.documentElement.getAttribute('data-ck-theme') !== 'dark';
    void import('./lights').then((m) => { if (gone) return; lights.current = m.buildLights(el, isDay(), calm); lights.current?.focus(sharp.current); lights.current?.run(true); el.dataset.on = ''; }).catch(() => {});
    const o = new ResizeObserver(() => lights.current?.size()), t = new MutationObserver(() => lights.current?.day(isDay())); o.observe(el); t.observe(document.documentElement, { attributes: true, attributeFilter: ['data-ck-theme'] });
    return () => { gone = true; o.disconnect(); t.disconnect(); lights.current?.end(); lights.current = null; };
  }, [calm]);
  useEffect(() => { lights.current?.run(seen); }, [seen]);
  useEffect(() => { sharp.current = now ? 1 : busy ? (found.length ? .8 : 0) : .12; lights.current?.focus(sharp.current); }, [now, busy, found.length]);

  // Nobody points at anything: the lens looks for something by itself.
  useEffect(() => { if (calm || busy || now || !seen) return; const id = window.setInterval(() => { if (!held.current) setAim((a) => { const shown = [...(field.current?.children ?? [])].map((x, i) => ((x as HTMLElement).offsetParent ? i : -1)).filter((i) => i >= 0); return shown.length ? shown[(shown.indexOf(a) + 5) % shown.length] : a; }); }, 2600); return () => window.clearInterval(id); }, [calm, busy, now, seen]);
  useEffect(() => {
    const put = () => { const b = field.current?.children[aim]?.querySelector('button') as HTMLElement | null, u = field.current; if (!b || !u) return; const r = b.getBoundingClientRect(), p = u.getBoundingClientRect(); setMark({ left: r.left - p.left, top: r.top - p.top, width: r.width, height: r.height }); };
    put(); window.addEventListener('resize', put); return () => window.removeEventListener('resize', put);
  }, [aim, l, busy, now]);

  const show = useCallback((id: string | null) => { from.current = id ? (document.activeElement as HTMLElement) : from.current; setOpen(id); setSaid(null); window.history.replaceState(null, '', id ? `#${id}` : window.location.pathname + window.location.search); }, []);
  // A link from another page opens its answer.
  useEffect(() => { const look = () => { const id = window.location.hash.slice(1); if (answers.some((a) => a.id === id)) setOpen(id); }; look(); window.addEventListener('hashchange', look); return () => window.removeEventListener('hashchange', look); }, [answers]);
  useEffect(() => { if (!open) return; card.current?.focus({ preventScroll: true }); const r = card.current?.getBoundingClientRect(); if (r && (r.top < 70 || r.top > window.innerHeight * .6)) window.scrollTo({ top: window.scrollY + r.top - 110, behavior: calm ? 'auto' : 'smooth' }); }, [open, calm]);
  const shut = () => { show(null); (from.current ?? input.current)?.focus({ preventScroll: true }); };
  const next = () => { const pool = busy && found.length > 1 ? found : answers.filter((a) => a.topic === now?.topic); const i = pool.findIndex((a) => a.id === open); show(pool[(i + 1) % pool.length].id); };
  const ask = localPath('/user/contact_us', l), carry = (text: string) => () => keepNote({ subject: text.slice(0, 120), message: '' });

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Navbar themed />
      <main className="ln hq" data-no-translate="">
        <section className="hq-top" ref={box} onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); lights.current?.point(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1); }}>
          <canvas ref={canvas} aria-hidden="true" />
          <div className="ln-in">
            <Title as="h1" text={c.title} />
            <p>{c.line}</p>
            <form role="search" onSubmit={(e) => { e.preventDefault(); if (found[0] && busy) show(found[0].id); }} data-state={busy ? (found.length ? 'lock' : 'lost') : undefined}>
              <input ref={input} type="search" aria-label={c.search} placeholder={c.holder} value={typed} maxLength={120} autoComplete="off" data-cap="off" onChange={(e) => { setTyped(e.target.value); if (open) show(null); }} />
              {typed && <button type="button" aria-label={c.clear} onClick={() => { setTyped(''); input.current?.focus(); }}>×</button>}
              <i /><i /><i /><i />
            </form>
            <p className="hq-count" role="status">{busy && !now ? (found.length ? c.found(found.length) : c.none(typed.trim())) : ''}</p>

            {now ? (
              <div className="hq-card" ref={card} tabIndex={-1} key={now.id} onKeyDown={(e) => { if (e.key === 'Escape') shut(); }}>
                <small>{now.topic in c.by ? c.by[now.topic].name : ''}</small><button type="button" className="hq-shut" aria-label={c.close} onClick={shut}>×</button>
                <h2>{now.q}</h2><p>{now.a}</p>
                <div className="hq-acts">{now.go && <a className="ln-btn ln-btn-pink" href={whereTo(now.go, l)} onClick={now.go === 'contact' ? carry(now.q) : undefined}>{c.go[now.go]}</a>}{shownAt(now.id, l) && <a className="ln-btn ln-btn-line" href={shownAt(now.id, l)!}>{SHOW[l]}</a>}<button type="button" className="ln-btn ln-btn-line" onClick={next}>{c.next}</button></div>
                <div className="hq-clear" aria-live="polite">{said === null ? <><span>{c.helped}</span><button type="button" onClick={() => { setSaid('yes'); vote(now.id, 'yes'); }}>{c.yes}</button><button type="button" onClick={() => { setSaid('no'); vote(now.id, 'no'); }}>{c.no}</button></> : said === 'yes' ? <span>{c.thanks}</span> : <><span>{c.sorry}</span><a href={ask} onClick={carry(now.q)}>{c.take}</a></>}</div>
              </div>
            ) : busy ? (
              found.length ? <ol className="hq-found">{found.map((a) => <li key={a.id}><button type="button" onClick={() => show(a.id)}><b>{a.q}</b><span>{a.a}</span></button></li>)}</ol>
                : <div className="hq-none"><p>{c.noneLine}</p><a className="ln-btn ln-btn-pink" href={ask} onClick={carry(typed.trim())}>{c.take}</a></div>
            ) : (
              <div className="hq-field" role="group" aria-label={c.field} onPointerLeave={() => { held.current = false; }}>
                <ul ref={field}>{FIELD.map(([id, z], i) => { const a = answers.find((x) => x.id === id) as Answer; return <li key={id} data-z={z} data-off={Math.min(3, Math.abs(z - FIELD[aim][1]))} data-aim={aim === i || undefined}><button type="button" onPointerEnter={() => { held.current = true; setAim(i); }} onFocus={() => { held.current = true; setAim(i); }} onBlur={() => { held.current = false; }} onClick={() => show(id)}>{a.q}</button></li>; })}</ul>
                <div className="hq-aim" key={aim} style={mark} aria-hidden="true"><i /><i /><i /><i /></div>
              </div>
            )}
          </div>
        </section>

        <section className="hq-subjects" aria-labelledby="hq-subjects">
          <div className="ln-in">
            <Title id="hq-subjects" text={c.subjects} />
            <ul>{TOPICS.map((t) => { const mine = answers.filter((a) => a.topic === t), path = localPath(`/user/help/${t}`, l); return <li key={t}><h3><a href={path}>{c.by[t].name}</a></h3><ul>{mine.slice(0, 3).map((a) => <li key={a.id}><a href={`${path}#${a.id}`}>{a.q}</a></li>)}</ul><a className="ln-text" href={path}>{c.all(mine.length)}</a>{t === 'payment' && <a className="ln-text" href={whereTo('methods', l)}>{c.methods}</a>}</li>; })}</ul>
          </div>
        </section>
        <Ask />
      </main>
      <Footer />
    </>
  );
}
