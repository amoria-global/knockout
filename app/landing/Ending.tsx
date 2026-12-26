'use client';
import { GET_APP_PAGE_URL } from '@/lib/qr/eventQr';
import { CONTACT } from '@/lib/seo/facts';
import QrCodeSvg from '../components/QrCodeSvg';
import { useLanguage } from '../providers/LanguageProvider';
import PayCards from '../components/PayCards';
import { useCopy } from './copy';
import { Countdown, FilmGate, useProjector } from './FilmLeader';
import { PAYING, QUESTIONS } from './faq';
import Title from './Title';
import { frame } from './wall';

/** Questions and the app. The words are in faq.ts. */
export function Ask() {
  const c = useCopy();
  const { locale } = useLanguage();
  const { sum, faq } = QUESTIONS[locale as keyof typeof QUESTIONS] ?? QUESTIONS.en;
  return (
    <section id="ask" className="ln-ask" aria-labelledby="ln-ask-title">
      <div className="ln-in ln-ask-in" data-no-translate="">
        <div>
          <Title id="ln-ask-title" text={c.ask.title} />
          <p className="ln-sum">{sum}</p>
          <div className="ln-faq">{faq.map(({ q, a }, i) => <details key={i} name="faq"><summary>{q}</summary>{i === PAYING ? <div className="ln-faq-pay"><PayCards look="hand" /><p>{a.slice(a.indexOf('. ') + 2)}</p></div> : <p>{a}</p>}</details>)}</div>
          <p className="ln-after"><a href="/user/privacy-policy">{c.ask.privacy}</a></p>
        </div>
        <aside className="ln-app">
          <h3>{c.ask.app}</h3>
          <p>{c.ask.appLine}</p>
          <div className="ln-qr"><QrCodeSvg value={GET_APP_PAGE_URL} size={168} /><span>{c.ask.scan}</span></div>
          <p className="ln-help"><b>{c.ask.help}</b> <a href={`tel:${CONTACT.phone.replace(/ /g, '')}`}>{CONTACT.phone}</a></p>
        </aside>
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
