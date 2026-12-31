'use client';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { pathLocale } from '@/lib/i18n/paths';
import { faqJsonLd } from '@/lib/seo/facts';
import { pauseOffscreen } from '@/lib/motion/pauseOffscreen';
import { scriptJson } from '@/lib/seo/safeHtml';
import { THEME_SCRIPT, useThemedPage } from '@/lib/theme/theme';
import Navbar from '../components/navbar';
import type { LandingData } from './data';
import { QUESTIONS } from './faq';
import Hero from './Hero';
import LiveAmbient from './LiveAmbient';
import '../styles/base.css';
import './landing.css';
import './dark.css';

// All of these are in the first answer from the server. Loading them as parts lets the browser bring them to life one at a time, with the
// hero first, instead of holding a phone still while the whole page wakes up.
const FindYourself = dynamic(() => import('./FindYourself'));
const Modes = dynamic(() => import('./Modes'));
const Days = dynamic(() => import('./Days'));
const Screens = dynamic(() => import('./Screens'));
const Book = dynamic(() => import('./Book'));
const Live = dynamic(() => import('./Live'));
const Pay = dynamic(() => import('./Pay'));
const Creators = dynamic(() => import('./Creators'));
const Now = dynamic(() => import('./Now'));
const Where = dynamic(() => import('./Where'));
const Ask = dynamic(() => import('./Ending').then((m) => m.Ask));
const LastFrame = dynamic(() => import('./Ending').then((m) => m.LastFrame));
const Footer = dynamic(() => import('../components/footer'));

/** The home page: any event, from booking to memory. See docs/landing/DESIGN_DIRECTION.md. */
export default function Landing({ data }: { data: LandingData }) {
  useEffect(() => pauseOffscreen(document), []);
  useThemedPage();
  // By the address, not by the visitor's choice: this is for search engines.
  const language = pathLocale(usePathname()) ?? 'en';
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: scriptJson(faqJsonLd(QUESTIONS[language].faq, language)) }} />
      <Navbar themed />
      <main className="ln">
        <LiveAmbient />
        <div data-no-translate="">
          <Hero />
          <FindYourself />
          <Modes />
          <Days />
          <Screens />
          <Book cards={data.cards} categories={data.categories} total={data.total} slugs={data.slugs} />
          <Live />
          <Pay />
          <Creators />
          <Now events={data.events} explore={data.explore} />
          <Where towns={data.towns} slugs={data.slugs} />
        </div>
        <Ask />
        <div data-no-translate=""><LastFrame /></div>
      </main>
      <Footer />
    </>
  );
}
