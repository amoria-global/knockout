'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { FEATURE_LIST, featurePath } from '@/lib/features/list';
import { localPath } from '@/lib/i18n/paths';
import { THEME_SCRIPT, useThemedPage } from '@/lib/theme/theme';
import Navbar from '../components/navbar';
import { IS } from '../landing/definition';
import Title from '../landing/Title';
import Dial from './Dial';
import Sign from './Sign';
import { SHORT } from './words/short';
import { useL } from './words/use';
import '../components/sizes.css';
import '../styles/base.css';
import './feature.css';

const Footer = dynamic(() => import('../components/footer'));

/** All eight on one page, with what Connekyt is in the company's own words. */
export default function Hub() {
  useThemedPage();
  const l = useL(), s = SHORT[l];
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Navbar themed />
      <main className="ln fp" data-no-translate="">
        <section className="fp-hub" aria-labelledby="fh-title">
          <div className="ln-in"><div className="fp-hub-say"><Title as="h1" id="fh-title" text={s.h1} /><p>{s.line}</p></div><Dial /></div>
        </section>
        <section className="fp-all" aria-labelledby="fh-all">
          <div className="ln-in">
            <div><Title id="fh-all" text={s.all} /><p>{IS[l]}</p></div>
            <ul>{FEATURE_LIST.map((f) => <li key={f.id}><Link href={localPath(featurePath(f.slug), l)} prefetch={false}><Sign id={f.id} size={30} /><h3>{s.names[f.id]}</h3><p>{s.lines[f.id]}</p></Link></li>)}</ul>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
