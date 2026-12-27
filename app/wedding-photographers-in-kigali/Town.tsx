'use client';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useState } from 'react';
import { THEME_SCRIPT, useThemedPage } from '@/lib/theme/theme';
import Navbar from '../components/navbar';
import { useLanguage } from '../providers/LanguageProvider';
import Notes from '../landing/Notes';
import Title from '../landing/Title';
import { rwf, TOWN } from './copy';
import { stepOf, type Kigali, type Person } from './data-shape';
import '../components/sizes.css';
import '../styles/base.css';
import '../landing/landing.css';
import '../landing/dark.css';
import './town.css';

const Footer = dynamic(() => import('../components/footer'));
const FIRST = 12;

/** One town and one kind of work, in figures counted from the directory. */
export default function Town({ data }: { data: Kigali | null }) {
  useThemedPage();
  const { locale } = useLanguage();
  const c = TOWN[locale as keyof typeof TOWN] ?? TOWN.en;
  const [step, setStep] = useState<number | null>(null);
  const [all, setAll] = useState(false);
  const people = data?.people ?? [];
  const at = c.steps.map((_, i) => people.filter((p) => stepOf(p) === i));
  const chosen = step === null ? people : at[step];
  const shown = all ? chosen : chosen.slice(0, FIRST);
  const low = data?.low ? rwf(data.low) : '', mid = data?.middle ? rwf(data.middle) : '';
  const price = (p: Person) => (p.price ? `${c.from} ${p.currency} ${p.price.toLocaleString('en-US')}` : c.ask);

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Navbar themed />
      <main className="ln tw" data-no-translate="">
        <section className="tw-top" aria-labelledby="tw-title">
          <div className="ln-in tw-top-in">
            <div>
              <Title as="h1" id="tw-title" text={c.title} />
              <p>{data && low ? c.line(data.total, low, mid) : c.lineBare}</p>
              <div className="ln-acts">
                <a className="ln-btn ln-btn-pink" href="/user/photographers?category=wedding">{c.find}</a>
                {people.length > 0 && <a className="ln-btn ln-btn-2 ln-btn-line" href="#cost">{c.how}</a>}
              </div>
            </div>
            <ul className="tw-lead">
              {people.slice(0, 3).map((p, i) => (
                <li key={p.id}><a href={p.href}><Image src={p.photo} alt="" fill sizes="(max-width: 767px) 33vw, 240px" priority={i === 0} /><span>{p.name}</span></a></li>
              ))}
            </ul>
          </div>
        </section>

        {people.length > 0 && (
          <section id="cost" className="tw-cost" aria-labelledby="tw-cost-title">
            <div className="ln-in">
              <Title id="tw-cost-title" text={c.cost} />
              <p>{c.costLine}</p>
              <div className="tw-bars" role="group" aria-label={c.costLine}>
                {at.map((list, i) => (
                  <button key={c.steps[i]} type="button" className="ck-keep-radius" aria-pressed={step === i} onClick={() => { setStep(step === i ? null : i); setAll(false); }}>
                    <span className="tw-pile" aria-hidden="true">{list.map((p) => <i key={p.id}><Image src={p.photo} alt="" width={48} height={48} /></i>)}</span>
                    <b>{c.steps[i]}</b><small>{c.people(list.length)}</small>
                  </button>
                ))}
              </div>
              <p className="ln-fine">{c.costNote}</p>
            </div>
          </section>
        )}

        {people.length > 0 && (
          <section className="tw-who" aria-labelledby="tw-who-title">
            <div className="ln-in">
              <div className="tw-who-top">
                <Title id="tw-who-title" text={c.who} />
                {step !== null && <button type="button" className="ln-chip" onClick={() => setStep(null)}>{c.all}</button>}
              </div>
              <p role="status">{chosen.length ? `${step === null ? '' : `${c.steps[step]}: `}${c.people(chosen.length)}` : c.none}</p>
              <ul className="tw-grid">
                {shown.map((p) => (
                  <li key={p.id}><a href={p.href}><span><Image src={p.photo} alt="" fill sizes="(max-width: 767px) 46vw, 290px" /></span><b>{p.name}</b><small>{price(p)}</small></a></li>
                ))}
              </ul>
              {chosen.length > shown.length && <button type="button" className="ln-btn ln-btn-2 ln-btn-line" onClick={() => setAll(true)}>{c.more(chosen.length)}</button>}
            </div>
          </section>
        )}

        <section className="tw-day ln-dots" aria-labelledby="tw-day-title">
          <div className="ln-in"><Title id="tw-day-title" text={c.day} /><p>{c.dayLine}</p><Notes list={c.parts} className="tw-four" /></div>
        </section>
        <section className="tw-agree" aria-labelledby="tw-agree-title">
          <div className="ln-in"><Title id="tw-agree-title" text={c.agree} /><Notes list={c.agreeList} /></div>
        </section>
        <section className="tw-ask" aria-labelledby="tw-ask-title">
          <div className="ln-in">
            <Title id="tw-ask-title" text={c.faq} />
            <div className="ln-faq">{c.questions(data?.total ?? 0, low, mid).map(({ q, a }) => <details key={q} name="faq"><summary>{q}</summary><p>{a}</p></details>)}</div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
