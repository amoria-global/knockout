'use client';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { TOPICS, type Topic } from '@/lib/help/paths';
import { localPath } from '@/lib/i18n/paths';
import { THEME_SCRIPT, useThemedPage } from '@/lib/theme/theme';
import Navbar from '../components/navbar';
import { useL } from '../features/words/use';
import { keepNote } from '../hall/note';
import Title from '../landing/Title';
import { ANSWERS } from './answers';
import Ask from './Ask';
import { HELP_COPY } from './copy';
import { LIVE_GUIDE, ROWS } from './live';
import { useTeam } from './team';
import { whereTo } from './where';
import '../components/sizes.css';
import '../styles/base.css';
import './help.css';

const Footer = dynamic(() => import('../components/footer'));

/** The guide for hosts who go live, on the page for technical help. */
function Live() {
  const g = LIVE_GUIDE[useL()], say = (s: string) => s.replace(' to ', ` ${g.to} `);
  return (
    <section className="hq-live" id="live" aria-labelledby="hq-live">
      <div className="ln-in">
        <header><Title id="hq-live" text={g.title} /><p>{g.line}</p></header>
        <div className="hq-ways">{[[g.browser, g.steps], [g.obs, g.encoder]].map(([name, steps]) => <div key={name as string}><h3>{name}</h3><ol>{(steps as string[]).map((s) => <li key={s}>{s}</li>)}</ol></div>)}</div>
        <div className="hq-ways">
          <div><h3>{g.output}</h3><table><thead><tr>{g.cols.map((x) => <th key={x} scope="col">{x}</th>)}</tr></thead><tbody>{ROWS.map((r) => <tr key={r.speed}><th scope="row">{say(r.speed)}</th><td>{r.bitrate}</td><td>{r.res}</td></tr>)}</tbody></table></div>
          <div><h3>{g.tips}</h3><ul>{g.tip.map((t) => <li key={t}>{t}</li>)}</ul></div>
        </div>
        <h3>{g.problems}</h3><div className="ln-faq">{g.problem.map((p) => <details key={p.problem} name="live"><summary>{p.problem}</summary><p>{p.fixes}</p></details>)}</div>
      </div>
    </section>
  );
}

export default function TopicPage({ topic }: { topic: Topic }) {
  useThemedPage();
  const l = useL(), c = HELP_COPY[l], { answers } = useTeam(ANSWERS[l]), mine = answers.filter((a) => a.topic === topic), s = c.by[topic], [at, setAt] = useState('');
  useEffect(() => {
    const io = new IntersectionObserver((es) => { const e = es.find((x) => x.isIntersecting); if (e) setAt(e.target.id); }, { rootMargin: '-22% 0px -66% 0px' });
    document.querySelectorAll('.hq-list article').forEach((x) => io.observe(x)); return () => io.disconnect();
  }, [mine.length, l]);
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Navbar themed />
      <main className="ln hq" data-no-translate="">
        <section className="hq-head"><div className="ln-in"><p><a className="ln-text" href={localPath('/user/help-center', l)}>{c.center}</a></p><Title as="h1" text={s.title} /><p>{s.line}</p></div></section>
        <section className="hq-list">
          <div className="ln-in">
            <nav aria-label={c.here}>{mine.map((a) => <a key={a.id} href={`#${a.id}`} aria-current={at === a.id ? 'true' : undefined}>{a.q}</a>)}</nav>
            <div>{mine.map((a) => <article key={a.id} id={a.id} data-at={at === a.id || undefined} lang={a.id.startsWith('team-') ? 'en' : undefined}><h2>{a.q}</h2><p>{a.a}</p>{a.go && <a className="ln-text" href={whereTo(a.go, l)} onClick={a.go === 'contact' ? () => keepNote({ subject: a.q, message: '' }) : undefined}>{c.go[a.go]}</a>}</article>)}</div>
          </div>
        </section>
        {topic === 'technical-support' && <Live />}
        <nav className="hq-more" aria-label={c.other}><div className="ln-in"><h2>{c.other}</h2><p>{TOPICS.filter((t) => t !== topic).map((t) => <a key={t} className="ln-btn ln-btn-line" href={localPath(`/user/help/${t}`, l)}>{c.by[t].name}</a>)}{topic === 'payment' && <a className="ln-btn ln-btn-line" href={whereTo('methods', l)}>{c.methods}</a>}</p></div></nav>
        <Ask />
      </main>
      <Footer />
    </>
  );
}
