'use client';
import dynamic from 'next/dynamic';
import { useEffect } from 'react';
import { FAQ_JSONLD } from '@/lib/seo/facts';
import { pauseOffscreen } from '@/lib/motion/pauseOffscreen';
import { scriptJson } from '@/lib/seo/safeHtml';
import { THEME_SCRIPT, useThemedPage } from '@/lib/theme/theme';
import Navbar from '../components/navbar';
import type { LandingData } from './data';
import Hero from './Hero';
import LiveAmbient from './LiveAmbient';
import './landing.css';
import './dark.css';

// All of these are in the first answer from the server. Loading them as parts lets the browser bring them to life one at a time, with the
// hero first, instead of holding a phone still while the whole page wakes up.
const FindYourself = dynamic(() => import('./FindYourself'));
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
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: scriptJson(FAQ_JSONLD) }} />
      <Navbar themed />
      <main className="ln">
        <LiveAmbient />
        <div data-no-translate="">
          <Hero />
          <FindYourself />
          <Days />
          <Screens />
          <Book cards={data.cards} categories={data.categories} total={data.total} />
          <Live />
          <Pay />
          <Creators />
          <Now events={data.events} explore={data.explore} />
          <Where towns={data.towns} />
        </div>
        <Ask />
        <div data-no-translate=""><LastFrame /></div>
      </main>
      <Footer />
    </>
  );
}
