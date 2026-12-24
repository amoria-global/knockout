'use client';
import { FAQ, SUMMARY } from '@/lib/seo/facts';
import { GET_APP_PAGE_URL } from '@/lib/qr/eventQr';
import QrCodeSvg from '../components/QrCodeSvg';
import { StoreBadges } from '../components/StoreBadges';
import { useCopy } from './copy';
import { frame } from './wall';

/** Questions and the app. The questions stay in lib/seo/facts.ts, which also feeds the structured data; the site translator turns them. */
export function Ask() {
  const c = useCopy();
  return (
    <section className="ln-ask" aria-labelledby="ln-ask-title">
      <div className="ln-in ln-ask-in">
        <div>
          <h2 id="ln-ask-title" data-no-translate="">{c.ask.title}</h2>
          <p className="ln-sum">{SUMMARY}</p>
          <div className="ln-faq">{FAQ.map(({ q, a }) => <details key={q} name="faq"><summary>{q}</summary><p>{a}</p></details>)}</div>
        </div>
        <aside className="ln-app" data-no-translate="">
          <h3>{c.ask.app}</h3>
          <p>{c.ask.appLine}</p>
          <div className="ln-qr"><QrCodeSvg value={GET_APP_PAGE_URL} size={168} /><span>{c.ask.scan}</span></div>
          <StoreBadges size="md" />
        </aside>
      </div>
    </section>
  );
}

const ROLL = ['0013', '0036', '0145', '0307', '0366', '0194', '0376', '0447'];

/** The roll of film from the day, wound on to its last frame, which is empty. */
export function LastFrame() {
  const c = useCopy();
  return (
    <section className="ln-last" aria-labelledby="ln-last-title">
      <div className="ln-roll">
        {ROLL.map((id, i) => <span key={id} className="ln-roll-f" aria-hidden="true"><img src={frame(id)} alt="" width={330} height={440} loading="lazy" decoding="async" /><small>{i + 29}</small></span>)}
        <div className="ln-roll-you">
          <h2 id="ln-last-title">{c.last.title} <em>{c.last.yours}</em></h2>
          <p>{c.last.line}</p>
          <div className="ln-acts">
            <a className="ln-btn ln-btn-pink" href="/user/find-my-photos">{c.hero.find}</a>
            <a className="ln-btn ln-btn-glass" href="/user/photographers">{c.hero.book}</a>
          </div>
        </div>
      </div>
    </section>
  );
}
