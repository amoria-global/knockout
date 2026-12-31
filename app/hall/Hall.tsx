'use client';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { THEME_SCRIPT, useThemedPage } from '@/lib/theme/theme';
import Navbar from '../components/navbar';
import { useL } from '../features/words/use';
import { useCalm, useSeen } from '../landing/hooks';
import Notes from '../landing/Notes';
import Title from '../landing/Title';
import { HALL } from './copy';
import { keepNote } from './note';
import type { Ring } from './ring';
import type { Wall } from './wall';
import '../components/sizes.css';
import '../styles/base.css';
import '../styles/metal.css';
import './hall.css';

const Footer = dynamic(() => import('../components/footer'));
export const EVENT = '/user/events/umudende-live-concert';
export const IGIHE = { site: 'https://www.igihe.com', instagram: 'https://www.instagram.com/igiheofficial/' };
const isDay = () => document.documentElement.getAttribute('data-ck-theme') !== 'dark';

/** The hall: a wall in relief under one light, with what hangs on it. The light follows the hand, and every shadow falls away from it. */
function Front() {
  const l = useL(), c = HALL[l], calm = useCalm();
  const box = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), seen = useSeen(box), goal = useRef<{ x: number; y: number; by: number } | null>(null);

  const wall = useRef<Wall | null>(null), lamp = useRef<{ x: number; y: number } | null>(null), spots = useRef<{ el: HTMLElement; x: number; y: number }[]>([]);
  /** Puts the light somewhere: on the wall, and in the shadow of everything that hangs. */
  const shine = (x: number, y: number) => {
    lamp.current = { x, y }; wall.current?.light(x, y);
    for (const s of spots.current) { const dx = s.x - x, dy = s.y - y, d = Math.hypot(dx, dy) || 1, k = Math.min(34, 8 + d * .045); s.el.style.setProperty('--sx', `${((dx / d) * k).toFixed(1)}px`); s.el.style.setProperty('--sy', `${((dy / d) * k + 6).toFixed(1)}px`); s.el.style.setProperty('--lit', (1 / (1 + (d / 620) ** 2)).toFixed(3)); }
  };
  useEffect(() => {
    const el = box.current!, cv = canvas.current!; let gone = false;
    const fit = () => {
      const b = el.getBoundingClientRect();
      spots.current = [...el.querySelectorAll<HTMLElement>('[data-hung]')].map((t) => { const r = t.getBoundingClientRect(); return { el: t, x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2 }; });
      const p = lamp.current ?? { x: b.width * .62, y: b.height * .24 }; wall.current?.size(); shine(p.x, p.y);
    };
    fit();
    void import('./wall').then((m) => { if (gone) return; wall.current = m.buildWall(cv, isDay()); if (wall.current) { cv.dataset.on = ''; fit(); } }).catch(() => {});
    const sizes = new ResizeObserver(fit), theme = new MutationObserver(() => wall.current?.day(isDay()));
    sizes.observe(el); theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-ck-theme'] });
    return () => { gone = true; sizes.disconnect(); theme.disconnect(); wall.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Left alone, the light wanders slowly by itself. A hand always goes first. For people who want no motion it moves only with the hand.
  useEffect(() => {
    const el = box.current; if (!el || !seen) return;
    let frame = 0, start = 0;
    const step = (t: number) => {
      start ||= t; frame = requestAnimationFrame(step);
      const w = el.clientWidth, h = el.clientHeight, g = goal.current, s = (t - start) / 1000, own = !!g && t - g.by < 4200, now = lamp.current ?? { x: w * .62, y: h * .24 };
      if (!own && calm) return;
      const to = own ? g! : { x: w * (.52 + .4 * Math.sin(s * .29 + .5)), y: h * (.36 + .22 * Math.sin(s * .43)) }, ease = own ? .16 : .02, dx = (to.x - now.x) * ease, dy = (to.y - now.y) * ease;
      if (Math.abs(dx) + Math.abs(dy) > .08) shine(now.x + dx, now.y + dy);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [seen, calm]); // eslint-disable-line react-hooks/exhaustive-deps

  const follow = (e: PointerEvent<HTMLElement>) => { const b = e.currentTarget.getBoundingClientRect(); goal.current = { x: e.clientX - b.left, y: e.clientY - b.top, by: performance.now() }; };
  return (
    <section ref={box} className="hf-front" aria-labelledby="hf-title" onPointerMove={follow} onPointerDown={follow}>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="ln-in">
        <div className="hf-say"><Title as="h1" id="hf-title" text={c.title} /><p>{c.line}</p><small><span className="hf-mouse">{c.move}</span><span className="hf-finger">{c.touch}</span></small></div>
        <ul className="hf-hung" aria-label={c.wall}>
          <li className="hf-big"><a href="#umudende" data-hung=""><span className="hf-frame"><Image src="/hall/sentore.webp" alt={c.moment.alt} width={900} height={1200} priority sizes="(max-width: 899px) 62vw, 420px" /></span><span className="hf-plate" data-metal="gold"><b>{c.hung.moment[0]}</b>{c.hung.moment[1]}</span></a></li>
          <li><a href="#igihe" data-hung=""><span className="hf-tile"><img src="/hall/igihe.webp" alt="" width={320} height={320} /></span><span className="hf-plate" data-metal="silver"><b>{c.hung.partner[0]}</b>{c.hung.partner[1]}</span></a></li>
          <li><a href="#free" data-hung="" className="hf-none"><span className="hf-tile"><i aria-hidden="true" /></span><span className="hf-plate" data-metal="silver"><b>{c.hung.free[0]}</b>{c.hung.free[1]}</span></a></li>
        </ul>
      </div>
    </section>
  );
}

/** The necklace the concert is named after. It is pulled, let go and rung. The program for it comes only when somebody gets near. */
function Necklace() {
  const l = useL(), c = HALL[l].moment, calm = useCalm();
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), ring = useRef<Ring | null>(null), near = useSeen(box, { margin: '400px', once: true }), seen = useSeen(box, { threshold: .3 });
  const [real, setReal] = useState(false), from = useRef<number | null>(null), told = useRef(false);
  useEffect(() => {
    if (!near || !canvas.current) return;
    let gone = false; const cv = canvas.current; let sizes: ResizeObserver | undefined;
    void import('./ring').then((m) => { if (gone) return; ring.current = m.buildRing(cv); if (ring.current) { setReal(true); sizes = new ResizeObserver(() => ring.current?.size()); sizes.observe(cv); } }).catch(() => {});
    return () => { gone = true; sizes?.disconnect(); ring.current?.end(); ring.current = null; };
  }, [near]);
  useEffect(() => { ring.current?.run(seen); if (seen && real && !calm && !told.current) { told.current = true; ring.current?.push(.95); } }, [seen, real, calm]);
  const angle = (e: PointerEvent) => { const b = canvas.current!.getBoundingClientRect(); return Math.max(-.6, Math.min(.6, ((e.clientX - from.current!) / b.width) * 1.7)); };
  const strike = () => { ring.current?.push(calm ? 0 : 1.25); void import('./ring').then((m) => m.chime()).catch(() => {}); };
  const up = (e: PointerEvent) => { if (from.current === null) return; const far = Math.abs(e.clientX - from.current); from.current = null; ring.current?.hold(null); if (far > 24) void import('./ring').then((m) => m.chime(.7)).catch(() => {}); else strike(); };
  return (
    <div ref={box} className="hf-neck" data-real={real || undefined}>
      <img src="/hall/umudende.webp" alt={c.still} width={760} height={860} loading="lazy" decoding="async" />
      <canvas ref={canvas} aria-hidden="true" onPointerDown={(e) => { from.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { if (from.current !== null && !calm) ring.current?.hold(angle(e)); }} onPointerUp={up} onPointerCancel={up} />
      <button type="button" className="ln-btn ln-btn-2 ln-btn-line" onClick={strike}>{c.ring}</button>
      <p className="ln-fine">{c.note}</p>
    </div>
  );
}

/** The empty place. A name written here is engraved at once, and goes along to the page where one writes to us. */
function Free() {
  const l = useL(), c = HALL[l].free, router = useRouter(), [name, setName] = useState(''), [field, setField] = useState(1), said = name.trim() || c.sample;
  const go = () => { if (name.trim()) keepNote({ subject: c.subject(name.trim()), message: c.message(name.trim(), c.fields[field]) }); router.push('/user/contact_us'); };
  return (
    <section id="free" className="hf-free" aria-labelledby="hf-free">
      <div className="ln-in">
        <div><Title id="hf-free" text={c.title} /><p>{c.line}</p>
          <label><b>{c.label}</b><input type="text" value={name} maxLength={28} placeholder={c.sample} autoComplete="organization" onChange={(e) => setName(e.target.value)} /></label>
          <p className="hf-field">{c.field}</p>
          <div className="ln-chips" role="group" aria-label={c.field}>{c.fields.map((f, i) => <button key={f} type="button" className="ln-chip" aria-pressed={i === field} disabled={i === 0} title={i === 0 ? c.taken : undefined} onClick={() => setField(i)}>{f}{i === 0 && <span className="ln-hear">, {c.taken}</span>}</button>)}</div>
          <div className="ln-acts"><button type="button" className="ln-btn ln-btn-pink" onClick={go}>{c.go}</button><small>{c.note}</small></div>
        </div>
        <div className="hf-niche" role="img" aria-label={`${said}, ${c.partner}, ${c.fields[field]}`}>
          <div className="hf-brass" data-metal="gold"><i /><i /><i /><i /><p style={{ '--n': Math.max(7, said.length) } as CSSProperties}>{said}</p><span>{c.partner}</span><small>{c.fields[field]}</small></div>
        </div>
      </div>
    </section>
  );
}

export default function Hall() {
  useThemedPage();
  const l = useL(), c = HALL[l], m = c.moment, p = c.partner;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Navbar themed />
      <main className="ln hf" data-no-translate="">
        <Front />

        <section id="umudende" className="hf-moment" aria-labelledby="hf-moment">
          <div className="hf-him"><Image src="/hall/sentore-tall.webp" alt={m.alt} fill sizes="(max-width: 899px) 100vw, 50vw" /></div>
          <div className="hf-tell">
            <Title id="hf-moment" text={m.title} />
            <p className="hf-by"><b>{m.by}</b><span>{m.where}</span></p>
            <p className="hf-lead">{m.lead}</p>
            <a className="ln-text" href={EVENT}>{m.event}</a>
          </div>
        </section>

        <section className="hf-name" aria-labelledby="hf-name">
          <div className="ln-in"><Necklace /><div><Title id="hf-name" text={m.name} /><p>{m.nameLine}</p><blockquote>{m.quote}</blockquote></div></div>
          <Notes className="ln-in" list={m.why} />
        </section>

        <section id="igihe" className="hf-partner" aria-labelledby="hf-partner">
          <div className="ln-in">
            <div className="hf-sign"><img src="/hall/igihe.webp" alt={p.logo} width={320} height={320} loading="lazy" decoding="async" /><b>Igihe</b><span className="hf-plate" data-metal="gold">{p.kind}</span></div>
            <div><Title id="hf-partner" text={p.title} /><p>{p.line}</p><blockquote>{p.said}</blockquote>
              <div className="ln-acts"><a className="ln-btn ln-btn-navy" href={IGIHE.site} target="_blank" rel="noopener noreferrer">{p.site}</a><a className="ln-btn ln-btn-line" href={IGIHE.instagram} target="_blank" rel="noopener noreferrer">{p.insta}</a></div>
            </div>
          </div>
        </section>

        <Free />

        <section className="hf-how" aria-labelledby="hf-how">
          <div className="ln-in"><Title id="hf-how" text={c.how.title} /><ol>{c.how.steps.map(([name, text]) => <li key={name}><h3>{name}</h3><p>{text}</p></li>)}</ol></div>
        </section>

        <section className="hf-ask" aria-labelledby="hf-ask">
          <div className="ln-in"><div><Title id="hf-ask" text={c.ask.title} /><a className="ln-text" href="/user/contact_us">{c.ask.more}</a></div>
            <div className="ln-faq">{c.ask.faq.map(({ q, a }) => <details key={q} name="faq"><summary>{q}</summary><p>{a}</p></details>)}</div></div>
        </section>
      </main>
      <Footer />
    </>
  );
}
