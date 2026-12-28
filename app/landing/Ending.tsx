'use client';
import type { CSSProperties } from 'react';
import { GET_APP_PAGE_URL, PLAY_STORE_URL } from '@/lib/qr/eventQr';
import { CONTACT } from '@/lib/seo/facts';
import QrCodeSvg from '../components/QrCodeSvg';
import { useLanguage } from '../providers/LanguageProvider';
import PayCards from '../components/PayCards';
import { useCopy } from './copy';
import { Countdown, FilmGate, useProjector } from './FilmLeader';
import { OPEN, PAYING, QUESTIONS } from './faq';
import Title from './Title';
import { frame } from './wall';

/** Lines from Kigali over the dots of world-dots.webp (1600 x 760), which was drawn from world.json. */
const WAYS = [
  { d: 'M910 481Q848 291 785 211', x: 785, y: 211 },
  { d: 'M910 481Q680 223 449 263', x: 449, y: 263 },
  { d: 'M910 481Q965 361 1020 342', x: 1020, y: 342 },
  { d: 'M910 481Q902 519 895 605', x: 895, y: 605 },
  { d: 'M910 481Q846 404 783 438', x: 783, y: 438 },
  { d: 'M910 481Q732 417 554 592', x: 554, y: 592 },
  { d: 'M910 481Q1090 253 1270 267', x: 1270, y: 267 },
];

/** Questions and the app. Six are answered in the open, the way the owner laid them out; the words are in faq.ts. */
export function Ask() {
  const c = useCopy();
  const { locale } = useLanguage();
  const { faq } = QUESTIONS[locale as keyof typeof QUESTIONS] ?? QUESTIONS.en;
  return (
    <section id="ask" className="ln-ask" aria-labelledby="ln-ask-title">
      <div className="ln-ask-map" aria-hidden="true">
        <i />
        <svg viewBox="0 0 1600 760" preserveAspectRatio="xMidYMid slice">
          {WAYS.map((w, i) => <g key={i} style={{ '--i': i } as CSSProperties}><path d={w.d} pathLength={100} /><path d={w.d} pathLength={100} className="ln-way" /><circle cx={w.x} cy={w.y} r={5} /></g>)}
          <circle cx={910} cy={481} r={8} className="ln-way-home" />
        </svg>
      </div>
      <div className="ln-in" data-no-translate="">
        <p className="ln-kick">{c.ask.kicker}</p>
        <Title id="ln-ask-title" text={c.ask.title} />
        <ul className="ln-asked">
          {OPEN.map((i) => <li key={i}><h3>{faq[i].q}</h3>{i === PAYING ? <><p>{faq[i].a.slice(faq[i].a.indexOf('. ') + 2)}</p><PayCards look="hand" /></> : <p>{faq[i].a}</p>}</li>)}
        </ul>
        <p className="ln-after ln-ask-go"><a href="/user/privacy-policy">{c.ask.privacy} <i aria-hidden="true">→</i></a><a href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer">{c.ask.payGo} <i aria-hidden="true">→</i></a></p>
        <div className="ln-ask-in">
          <div>
            <h3>{c.ask.more}</h3>
            <div className="ln-faq">{faq.map(({ q, a }, i) => !OPEN.includes(i) && <details key={i} name="faq"><summary>{q}</summary><p>{a}</p></details>)}</div>
          </div>
          <aside className="ln-app">
            <h3>{c.ask.app}</h3>
            <p>{c.ask.appLine}</p>
            <div className="ln-qr"><QrCodeSvg value={GET_APP_PAGE_URL} size={168} /><span>{c.ask.scan}</span></div>
            <p className="ln-help"><b>{c.ask.help}</b> <a href={`tel:${CONTACT.phone.replace(/ /g, '')}`}>{CONTACT.phone}</a></p>
          </aside>
        </div>
      </div>
    </section>
  );
}

const ROLL = ['c3', 'p1', 's3', '0145', 'g1', 'b4', '0307', '0447'];

/** The roll of film from the day, wound on to its last frame, which is empty. */
export function LastFrame() {
  const c = useCopy();
  const { paused, flip } = useProjector();
  return (
    <section className="ln-last" aria-labelledby="ln-last-title">
      <div className="ln-roll" data-paused={paused || undefined}>
        <FilmGate paused={paused} />
        {ROLL.map((id, i) => <span key={id} className="ln-roll-f" aria-hidden="true"><img src={frame(id)} alt="" width={330} height={440} loading="lazy" decoding="async" /><small>{i + 29}</small></span>)}
        <div className="ln-roll-you">
          <Countdown paused={paused} flip={flip} />
          <Title id="ln-last-title" text={`${c.last.title} *${c.last.yours}*`} />
          <p>{c.last.line}</p>
          <div className="ln-acts">
            <a className="ln-btn ln-btn-pink" href="/user/find-my-photos">{c.last.find}</a>
            <a className="ln-btn ln-btn-2 ln-btn-line" href="/user/photographers">{c.last.book}</a>
          </div>
        </div>
      </div>
    </section>
  );
}
