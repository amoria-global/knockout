'use client';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createPublicDonation, getPublicEventById } from '@/lib/APIs/public';
import { localPath } from '@/lib/i18n/paths';
import { THEME_SCRIPT, useThemedPage } from '@/lib/theme/theme';
import { useNight } from '../booking/night';
import Navbar from '../components/navbar';
import { useL } from '../features/words/use';
import { keepNote } from '../hall/note';
import { useCalm, useSeen } from '../landing/hooks';
import Title from '../landing/Title';
import type { Basket } from './basket';
import { GIVE_COPY } from './copy';
import { ROUNDS, say, useMoney, woven } from './money';
import { PATTERNS } from './patterns';
import '../components/sizes.css';
import '../styles/base.css';
import './give.css';

const Footer = dynamic(() => import('../components/footer'));
const Pay = dynamic(() => import('../components/XentriPayModal'), { ssr: false });
const Thanks = dynamic(() => import('../components/AppreciationModal'), { ssr: false });
const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** A piece of the pattern, flat, as it will stand in the basket. */
function Cloth({ i }: { i: number }) {
  const p = PATTERNS[i], w = 40, h = 11, from = [0, 1, 1, 3][i];
  return <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" shapeRendering="crispEdges"><rect width={w} height={h} fill={p.threads[0]} />{Array.from({ length: w * h }, (_, k) => { const x = k % w, y = Math.floor(k / w), t = p.at(h - y + from, x / [90, 100, 72, 80][i]); return t ? <rect key={k} x={x} y={y} width="1" height="1" fill={p.threads[t]} /> : null; })}</svg>;
}

function Weaving({ far, purpose, lid }: { far: number; purpose: number; lid: boolean }) {
  const l = useL(), c = GIVE_COPY[l], calm = useCalm(), box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), basket = useRef<Basket | null>(null), seen = useSeen(box), now = useRef({ far, purpose, lid, seen }), x = useRef<number | null>(null);
  now.current = { far, purpose, lid, seen };
  useEffect(() => {
    let gone = false; const el = canvas.current!;
    void import('./basket').then((m) => { if (gone) return; const n = now.current, b = m.buildBasket(el, n.purpose); if (!b) return; basket.current = b; if (calm) b.still(); b.weave(n.far); b.lid(n.lid); if (!calm) b.run(n.seen); el.dataset.on = ''; }).catch(() => {});
    const o = new ResizeObserver(() => basket.current?.size()); o.observe(el);
    return () => { gone = true; o.disconnect(); basket.current?.end(); basket.current = null; };
  }, [calm]);
  useEffect(() => { if (!calm) basket.current?.run(seen); }, [seen, calm]);
  useEffect(() => { basket.current?.weave(far); }, [far]);
  useEffect(() => { basket.current?.purpose(purpose); }, [purpose]);
  useEffect(() => { basket.current?.lid(lid); }, [lid]);
  return (
    <div className="gv-basket" ref={box} onPointerDown={(e) => { x.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerUp={() => { x.current = null; }} onPointerCancel={() => { x.current = null; }}
      onPointerMove={(e) => { if (x.current === null) return; basket.current?.turn((x.current - e.clientX) * .07); x.current = e.clientX; }}>
      <canvas ref={canvas} aria-hidden="true" />
      <p><b aria-live="polite">{c.basket(Math.round(far * ROUNDS))}</b> <span>{c.hand}</span></p>
    </div>
  );
}

export default function Give() {
  useThemedPage();
  const l = useL(), c = GIVE_COPY[l], m = useMoney(), night = useNight();
  const [event, setEvent] = useState<{ id: string; name: string } | null>(null), [cause, setCause] = useState(0), [cur, setCur] = useState('RWF'), [pick, setPick] = useState(2), [own, setOwn] = useState(''), [step, setStep] = useState<'gift' | 'who' | 'done'>('gift');
  const [f, setF] = useState({ first: '', last: '', email: '', words: '' }), [anon, setAnon] = useState(false), [tried, setTried] = useState(false), [busy, setBusy] = useState(false), [wrong, setWrong] = useState(''), [gift, setGift] = useState<{ id: string; amount: number; cur: string } | null>(null), [thanks, setThanks] = useState(false);
  const key = useRef({ of: '', id: '' }), head = useRef<HTMLHeadingElement>(null), end = useRef<HTMLDivElement>(null);

  // A link from an event page carries the event. Read after the first draw, so that the page itself stays ready-made.
  useEffect(() => { const id = new URLSearchParams(window.location.search).get('eventId'); if (!id) return; setEvent({ id, name: '' }); getPublicEventById(id).then((r) => { if (r.success && r.data?.title) setEvent({ id, name: r.data.title }); }).catch(() => {}); }, []);
  useEffect(() => { if (!m.codes.includes(cur)) setCur(m.base); }, [m, cur]);
  const first = useRef(true); useEffect(() => { if (first.current) { first.current = false; return; } const at = end.current ?? head.current; at?.focus({ preventScroll: true }); at?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [step]);

  const amounts = useMemo(() => m.into(cur), [m, cur]), amount = own ? Number(own) || 0 : amounts[Math.min(pick, amounts.length - 1)] ?? 0, money = say(amount, cur), far = woven(m.francs(amount, cur));
  const miss = { amount: amount > 0 ? '' : c.miss.amount, first: anon || f.first.trim() ? '' : c.miss.first, last: anon || f.last.trim() ? '' : c.miss.last, email: anon || MAIL.test(f.email.trim()) ? '' : c.miss.email };
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const what = event ? event.name || c.payTitle : c.causes[cause].name;

  const give = async (e?: FormEvent) => {
    e?.preventDefault(); setTried(true); if (busy) return;
    const bad = (['first', 'last', 'email'] as const).find((k) => miss[k]); if (bad) { document.getElementById(`gv-${bad}`)?.focus(); return; } if (miss.amount) { setStep('gift'); return; }
    // The same gift sent twice, after a lost answer or a closed window, is the same gift on the server.
    const words = [event ? '' : c.note(c.causes[cause].name), f.words.trim()].filter(Boolean).join(' '), of = JSON.stringify([amount, cur, cause, event?.id, anon, f]);
    if (key.current.of !== of) key.current = { of, id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}` };
    setBusy(true); setWrong('');
    try {
      const r = await createPublicDonation({ amount: String(amount), currencyId: m.id(cur), donorName: anon ? undefined : `${f.first.trim()} ${f.last.trim()}`, donorEmail: anon ? undefined : f.email.trim(), message: words, eventId: event?.id, idempotencyKey: key.current.id });
      if (!r.success || !r.data) throw new Error(r.error || ''); setGift({ id: r.data.id, amount, cur });
    } catch (x) { setWrong((x instanceof Error && x.message) || c.failed); } finally { setBusy(false); }
  };
  const again = () => { setStep('gift'); setTried(false); setOwn(''); setF((x) => ({ ...x, words: '' })); key.current = { of: '', id: '' }; };

  const field = (k: 'first' | 'last' | 'email', more: Record<string, string>) => <label className="gv-field" data-bad={(tried && !!miss[k]) || undefined}><span>{c[k]}</span><input id={`gv-${k}`} value={f[k]} onChange={set(k)} aria-invalid={tried && !!miss[k]} {...more} />{tried && miss[k] ? <small role="alert">{miss[k]}</small> : k === 'email' ? <i>{c.receipt}</i> : null}</label>;

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Navbar themed />
      <main className="ln gv" data-no-translate="">
        <section className="gv-top">
          <div className="ln-in">
            <header><Title as="h1" text={event ? c.eventTitle : c.title} /><p>{event ? c.eventLine(event.name || c.payTitle) : c.line}</p></header>
            <Weaving far={far} purpose={cause} lid={step !== 'gift'} />
            <div className="gv-form">
              {step === 'gift' && (
                <form onSubmit={(e) => { e.preventDefault(); if (amount > 0) { setTried(false); setStep('who'); } else setTried(true); }}>
                  <div className="gv-head"><h2 ref={head} tabIndex={-1}>{c.much}</h2><select aria-label={c.currency} value={cur} onChange={(e) => { setCur(e.target.value); setOwn(''); }}>{m.codes.map((x) => <option key={x}>{x}</option>)}</select></div>
                  <div className="gv-sums" role="group" aria-label={c.much}>{amounts.map((n, i) => <button key={n} type="button" aria-pressed={!own && Math.min(pick, amounts.length - 1) === i} onClick={() => { setPick(i); setOwn(''); }}>{n.toLocaleString('en-US')}</button>)}</div>
                  <label className="gv-field"><span>{c.own(cur)}</span><input inputMode="decimal" autoComplete="off" data-cap="off" value={own} placeholder="0" onChange={(e) => setOwn(e.target.value.replace(/,/g, '.').replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1').replace(/(\.\d\d)\d+/, '$1').slice(0, 10))} /></label>
                  {!event && <fieldset><legend>{c.what}</legend>{c.causes.map((x, i) => <button key={x.name} type="button" aria-pressed={cause === i} title={x.woven} onClick={() => setCause(i)}><Cloth i={i} /><b>{x.name}</b><span>{x.line}</span></button>)}</fieldset>}
                  {tried && miss.amount && <p className="gv-wrong" role="alert">{miss.amount}</p>}
                  <button type="submit" className="ln-btn ln-btn-pink">{amount > 0 ? c.on(money) : c.much}</button>
                  <p className="gv-once">{c.once}</p>
                </form>
              )}
              {step === 'who' && (
                <form onSubmit={give} noValidate>
                  <div className="gv-head"><h2 ref={head} tabIndex={-1}>{c.who}</h2><button type="button" onClick={() => setStep('gift')}>{c.back}</button></div>
                  <p className="gv-sum"><b>{money}</b><span>{what}</span></p>
                  <label className="gv-anon"><input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} /><span>{c.anon}{anon && <i>{c.anonLine}</i>}</span></label>
                  {!anon && <div className="gv-two">{field('first', { autoComplete: 'given-name' })}{field('last', { autoComplete: 'family-name' })}{field('email', { type: 'email', autoComplete: 'email' })}</div>}
                  <label className="gv-field"><span>{c.words}</span><textarea rows={2} maxLength={450} data-cap="sentence" value={f.words} onChange={set('words')} /><i>{c.wordsHint}</i></label>
                  {wrong && <p className="gv-wrong" role="alert"><b>{wrong}</b> {c.failedHint}</p>}
                  <button type="submit" className="ln-btn ln-btn-pink" disabled={busy}>{busy ? c.busy : wrong ? c.again : c.pay(money)}</button>
                  <p className="gv-once">{c.once}</p>
                </form>
              )}
              {step === 'done' && gift && <div className="gv-done" ref={end} tabIndex={-1}><Title text={c.done} /><p className="gv-sum"><b>{say(gift.amount, gift.cur)}</b><span>{what}</span></p><p>{c.doneLine}</p><button type="button" className="ln-btn ln-btn-line" onClick={again}>{c.doneMore}</button></div>}
            </div>
          </div>
        </section>

        <section className="gv-story" aria-labelledby="gv-story">
          <div className="ln-in">
            <figure className="gv-offer"><Image src="/give/offer.webp" alt={c.offerAlt} width={900} height={1150} sizes="(max-width: 900px) 92vw, 44vw" /></figure>
            <div>
              <Title id="gv-story" text={c.story} />
              {c.storyText.map((t) => <p key={t}>{t}</p>)}
              <figure className="gv-hand"><Image src="/give/weave.webp" alt={c.weaveAlt} width={1200} height={750} sizes="(max-width: 900px) 92vw, 46vw" /><figcaption>{c.weaveBy} <a href="https://commons.wikimedia.org/wiki/File:Rwandan_basket_weaving.jpg" target="_blank" rel="noopener noreferrer">Rogerirakoze</a>, <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a></figcaption></figure>
              <blockquote><p lang="rw">{c.proverb}</p><footer>{c.proverbSays}</footer></blockquote>
            </div>
          </div>
        </section>

        <section className="gv-facts" aria-labelledby="gv-facts">
          <div className="ln-in">
            <div><Title id="gv-facts" text={c.facts} /><h3>{c.ask}</h3><p>{c.askLine}</p><a className="ln-btn ln-btn-navy" href={localPath('/user/contact_us', l)} onClick={() => keepNote({ subject: c.askNote, message: '' })}>{c.askGo}</a></div>
            <div className="ln-faq">{c.list.map((q, i) => <details key={q.q} name="gv" open={i === 0}><summary>{q.q}</summary><p>{q.a}</p></details>)}</div>
          </div>
        </section>
      </main>
      <Footer />
      {gift && step === 'who' && <Pay isOpen onClose={() => setGift(null)} onSuccess={() => { setStep('done'); setThanks(true); }} amount={gift.amount} currencyCode={gift.cur} currencyId={m.id(gift.cur)} paymentType="donation" donationId={gift.id} title={c.payTitle} subtitle={c.paySub(say(gift.amount, gift.cur), what)} />}
      {thanks && gift && <Thanks isOpen type="donation" amount={gift.amount} currencyCode={gift.cur} autoCloseMs={0} night={night} onClose={() => setThanks(false)} />}
    </>
  );
}
