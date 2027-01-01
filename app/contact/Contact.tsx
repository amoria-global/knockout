'use client';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { localPath } from '@/lib/i18n/paths';
import { CONTACT } from '@/lib/seo/facts';
import { THEME_SCRIPT, useThemedPage } from '@/lib/theme/theme';
import Navbar from '../components/navbar';
import { useL } from '../features/words/use';
import { useCalm, useSeen } from '../landing/hooks';
import Title from '../landing/Title';
import { desk, type Desk } from './clock';
import { CONTACT_COPY } from './copy';
import Letter from './Letter';
import type { Streets } from './map';
import '../components/sizes.css';
import '../styles/base.css';
import './contact.css';

const Footer = dynamic(() => import('../components/footer'));
export const WAYS = {
  whatsapp: { value: CONTACT.phone, href: 'https://wa.me/250788437347', out: true }, phone: { value: CONTACT.phone, href: 'tel:+250788437347', out: false },
  email: { value: 'info@connekyt.com', href: 'mailto:info@connekyt.com', out: false }, office: { value: `${CONTACT.street}, ${CONTACT.city}`, href: 'https://maps.google.com/?q=EVA+PLAZA+Kigali', out: true },
} as const;
const isDay = () => document.documentElement.getAttribute('data-ck-theme') !== 'dark';
/** The middle of the runway, in steps of 5 metres from our door. */
const AIRPORT = { x: -640, y: -128 };

/** The city at night or by day, with the office in it, and the letter that goes there. */
function Front() {
  const l = useL(), c = CONTACT_COPY[l], calm = useCalm(), [now, setNow] = useState<Desk | null>(null), [came, setCame] = useState(0);
  const box = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), spot = useRef<HTMLDivElement>(null), streets = useRef<Streets | null>(null), seen = useSeen(box), on = useRef(false), [k, setK] = useState(.42);

  useEffect(() => { const tick = () => setNow(desk(new Date())); tick(); const id = window.setInterval(tick, 10000); return () => window.clearInterval(id); }, []);
  useEffect(() => {
    const el = box.current!, cv = canvas.current!; let gone = false;
    const look = (w: number) => { const b = el.getBoundingClientRect(), s = spot.current!.getBoundingClientRect(), step = w < 768 ? .3 : .42; setK(step); return { x: s.left - b.left + s.width / 2, y: s.top - b.top + s.height / 2, k: step }; };
    void Promise.all([import('./map'), fetch('/contact/kigali.json').then((r) => r.json())]).then(([m, city]) => {
      if (gone) return; streets.current = m.buildStreets(cv, city, look, isDay(), calm); if (!streets.current) return;
      if (on.current) streets.current.run(true); streets.current.size(); cv.dataset.on = '';
    }).catch(() => {});
    const sizes = new ResizeObserver(() => streets.current?.size()), theme = new MutationObserver(() => streets.current?.day(isDay()));
    sizes.observe(el); theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-ck-theme'] });
    return () => { gone = true; sizes.disconnect(); theme.disconnect(); streets.current?.end(); streets.current = null; };
  }, [calm]);
  useEffect(() => { on.current = seen; streets.current?.run(seen); }, [seen]);
  const to = useCallback(() => { const r = spot.current?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; }, []);

  // On a phone the letter is longer than the screen, so the page goes along to where the envelope and the map are.
  const follow = useCallback(() => { const s = spot.current; if (!s) return; const top = (window.innerWidth <= 900 ? s.parentElement! : box.current!).getBoundingClientRect().top; if (top < 40) window.scrollTo({ top: window.scrollY + top - 72, behavior: calm ? 'auto' : 'smooth' }); }, [calm]);

  return (
    <section className="ct-front-page" ref={box}>
      <canvas ref={canvas} role="img" aria-label={c.mapLabel} />
      <div className="ln-in">
        <div className="ct-words">
          <Title as="h1" text={c.title} />
          <p className="ct-line">{c.line}</p>
          <p className="ct-clock" data-open={now?.open || undefined}>{now ? <><b>{c.clock(now.time)}</b> {now.open ? c.open : c.back[now.back]}</> : ' '}</p>
          {now?.yours && <p className="ct-yours">{c.yours(now.yours[0], now.yours[1])}</p>}
          <div className="ct-place">
            <div className="ct-spot" ref={spot} style={{ '--k': k } as CSSProperties}>
              <i key={came} data-hit={came || undefined} />
              <span className="ct-air" style={{ left: `calc(50% + ${AIRPORT.x * k}px)`, top: `calc(50% + ${AIRPORT.y * k}px)` }}>{c.airport}</span>
              <a href={WAYS.office.href} target="_blank" rel="noopener noreferrer"><small>{c.office}</small><b>EVA Plaza</b><span>KK 84B St, Kicukiro</span><u>{c.way}</u></a>
            </div>
          </div>
        </div>
        <Letter to={to} onSend={follow} onThere={() => setCame((n) => n + 1)} />
      </div>
      <p className="ct-by">{c.mapBy} © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a></p>
    </section>
  );
}

export default function Contact() {
  useThemedPage();
  const l = useL(), c = CONTACT_COPY[l], [copied, setCopied] = useState('');
  const copy = async (k: string, v: string) => { try { await navigator.clipboard.writeText(v); setCopied(k); window.setTimeout(() => setCopied((x) => (x === k ? '' : x)), 1600); } catch { /* the words can still be selected */ } };
  const help = localPath('/user/help-center', l);
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Navbar themed />
      <main className="ln ct" data-no-translate="">
        <Front />
        <section className="ct-ways" aria-labelledby="ct-ways">
          <div className="ln-in">
            <header><Title id="ct-ways" text={c.ways} /><p>{c.hours}</p></header>
            <ul>
              {(Object.keys(WAYS) as (keyof typeof WAYS)[]).map((k) => (
                <li key={k}>
                  <h3>{c.list[k][0]}</h3>
                  <a href={WAYS[k].href} {...(WAYS[k].out ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{WAYS[k].value}</a>
                  <p>{c.list[k][1]}</p>
                  <button type="button" className="ln-btn ln-btn-2 ln-btn-line" aria-label={`${c.copy}: ${c.list[k][0]}`} onClick={() => copy(k, WAYS[k].value)}>{copied === k ? c.copied : c.copy}</button>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section className="ct-help" aria-labelledby="ct-help">
          <div className="ln-in">
            <div><Title id="ct-help" text={c.help} /><p>{c.helpLine}</p><a className="ln-btn ln-btn-navy" href={help}>{c.helpGo}</a></div>
            <ul>{c.asked.map((q, i) => <li key={q}><a href={`${help}#${['find-photos', 'refund', 'paid-nothing'][i]}`}>{q}</a></li>)}</ul>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
