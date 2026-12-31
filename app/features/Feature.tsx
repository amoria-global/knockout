'use client';
import dynamic from 'next/dynamic';
import { FEATURE_LIST, type FeatureId } from '@/lib/features/list';
import { THEME_SCRIPT, useThemedPage } from '@/lib/theme/theme';
import Navbar from '../components/navbar';
import Title from '../landing/Title';
import Dial from './Dial';
import TryIt, { type Real } from './Tries';
import { ALL } from './words/all';
import { SHORT } from './words/short';
import { useL } from './words/use';
import '../components/sizes.css';
import '../styles/base.css';
import '../landing/landing.css';
import '../landing/dark.css';
import './feature.css';

const Footer = dynamic(() => import('../components/footer'));
const after = (id: FeatureId) => FEATURE_LIST[(FEATURE_LIST.findIndex((f) => f.id === id) + 1) % FEATURE_LIST.length].id;

/** One feature: what it is, something to try, how it goes, what it does for whom, and the dial to go on. */
export default function Feature({ id, real }: { id: FeatureId; real: Real }) {
  useThemedPage();
  const l = useL(), w = ALL[l], s = SHORT[l], c = w[id], go = FEATURE_LIST.find((f) => f.id === id)!.go;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Navbar themed />
      <main className="ln fp" data-no-translate="">
        <section className="fp-top" data-id={id} aria-labelledby="fp-title">
          <div className="ln-in">
            <div className="fp-say">
              <p className="fp-name">{s.names[id]}</p>
              <Title as="h1" id="fp-title" text={c.h1} />
              <p>{s.lines[id]}</p>
              <a className="ln-btn ln-btn-pink" href={go} rel={go.includes('/auth/') ? 'nofollow' : undefined}>{c.go}</a>
            </div>
            <div className="fp-try"><TryIt id={id} t={w.try} real={real} /></div>
          </div>
        </section>

        <section className="fp-how" aria-labelledby="fp-how">
          <div className="ln-in">
            <Title id="fp-how" text={w.how} />
            <ol>{c.steps.map(([name, text]) => <li key={name}><h3>{name}</h3><p>{text}</p></li>)}</ol>
          </div>
        </section>

        <section className="fp-who ln-dots" aria-labelledby="fp-who">
          <div className="ln-in">
            <Title id="fp-who" text={w.who} />
            <div>{c.sides.map(([name, text]) => <div key={name}><h3>{name}</h3><p>{text}</p></div>)}</div>
          </div>
        </section>

        <section className="fp-ask" aria-labelledby="fp-ask">
          <div className="ln-in">
            <Title id="fp-ask" text={w.ask} />
            <div className="ln-faq">{c.faq.map(({ q, a }) => <details key={q} name="faq"><summary>{q}</summary><p>{a}</p></details>)}</div>
          </div>
        </section>

        <section className="fp-more" aria-labelledby="fp-more">
          <div className="ln-in"><Title id="fp-more" text={s.other} /><Dial first={after(id)} here={id} /></div>
        </section>
      </main>
      <Footer />
    </>
  );
}
