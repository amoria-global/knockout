'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useState } from 'react';
import { CONTACT } from '@/lib/seo/facts';
import { THEME_SCRIPT, useThemedPage } from '@/lib/theme/theme';
import Navbar from '../components/navbar';
import { IS } from '../landing/definition';
import Title from '../landing/Title';
import { useAbout } from './copy';
import Fall from './Fall';
import '../components/sizes.css';
import '../styles/base.css';
import './about.css';

const Footer = dynamic(() => import('../components/footer'));
const PICTURES = ['trust', 'care', 'best', 'grow', 'new'], DOORS = [['pro', '/user/auth/signup?userType=Photographer'], ['host', '/user/photographers'], ['you', '/user/find-my-photos']];
const WAY = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${CONTACT.street}, ${CONTACT.city}, Rwanda`)}`;

/** Who we are, in one fall from space to one smile, and then what we stand for, whom one meets here, and where our door is. */
export default function About() {
  useThemedPage();
  const { c, locale } = useAbout(), l = locale.slice(0, 2) as keyof typeof IS, [open, setOpen] = useState(0);
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Navbar themed />
      <main className="ln ab" data-no-translate="">
        <Fall />

        <section className="ln-in ab-why">
          <Title text={c.why} />
          <div>{[[c.what, IS[l]], c.mission, c.vision].map(([name, text]) => <div key={name}><h3>{name}</h3><p>{text}</p></div>)}</div>
        </section>

        <section className="ab-hold">
          <div className="ln-in">
            <Title text={c.hold} />
            <div className="ab-pair">
              <ul>{c.values.map(([name, text], i) => (
                <li key={PICTURES[i]} data-open={open === i || undefined}>
                  <h3><button type="button" aria-expanded={open === i} aria-controls={`ab-v${i}`} onClick={() => setOpen(i)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOpen(i); }}>{name}</button></h3>
                  <div id={`ab-v${i}`} inert={open !== i}><p>{text}</p></div>
                </li>
              ))}</ul>
              <div className="ab-print" aria-hidden="true">{PICTURES.map((x, i) => <img key={x} src={`/about/v-${x}.webp`} alt="" width={760} height={860} loading="lazy" decoding="async" data-on={open === i || undefined} style={{ rotate: `${[-2, 1.6, -1, 2.2, -1.8][i]}deg` }} />)}</div>
            </div>
          </div>
        </section>

        <section className="ln-in ab-who">
          <Title text={c.who} />
          <div>{c.doors.map(([name, text, go], i) => (
            <Link key={DOORS[i][0]} href={DOORS[i][1]} className="ab-door ck-keep-radius">
              <img src={`/about/for-${DOORS[i][0]}.webp`} alt="" width={760} height={980} loading="lazy" decoding="async" />
              <span><b>{name}</b><small>{text}</small><em>{go} <i aria-hidden="true">→</i></em></span>
            </Link>
          ))}</div>
        </section>

        <section className="ab-hello">
          <div className="ln-in">
            <div><Title text={c.hello} /><p>{c.helloLine}</p></div>
            <address>
              <a href={WAY} target="_blank" rel="noopener noreferrer"><small>{c.visit}</small><b>{CONTACT.street}</b><span>{CONTACT.city}, Rwanda</span></a>
              <a href={`tel:${CONTACT.phone.replace(/ /g, '')}`}><small>{c.call}</small><b>{CONTACT.phone}</b></a>
              <Link href="/user/contact_us"><small>{c.write}</small><b>{c.form}</b></Link>
            </address>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
