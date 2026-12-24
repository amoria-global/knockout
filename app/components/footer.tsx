'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { FaFacebookF, FaInstagram, FaLinkedinIn, FaXTwitter } from 'react-icons/fa6';
import { newsletterSubscribe } from '@/lib/APIs/public';
import { useToast } from '@/lib/notifications/ToastProvider';
import { CONTACT } from '@/lib/seo/facts';
import { useSiteCopy } from './siteCopy';
import { StoreBadges } from './StoreBadges';
import './footer.css';

const SOCIAL = [
  { icon: FaInstagram, href: 'https://www.instagram.com/connekyt/', label: 'Instagram' },
  { icon: FaXTwitter, href: 'https://x.com/connekyt', label: 'X' },
  { icon: FaLinkedinIn, href: 'https://www.linkedin.com/in/amoria-connekyt-b73b013b9/', label: 'LinkedIn' },
  { icon: FaFacebookF, href: 'https://www.facebook.com/search/top?q=amoria%20connekyt', label: 'Facebook' },
];
/** Pages that carry the section "How it works" points to. */
const HAS_HOW = new Set(['/', '/landing-next']);

export default function Footer() {
  const { footer: c } = useSiteCopy();
  const pathname = usePathname() ?? '';
  const l = c.links;
  const columns: { title: string; links: [string, string][] }[] = [
    { title: c.clients, links: [
      ['/user/find-my-photos', l.find], ['/user/photographers', l.book], ['/user/events', l.events], ['/explore', l.explore],
      ...(HAS_HOW.has(pathname) ? [['#how-it-works', l.how] as [string, string]] : []), ['/user/hall-of-fame', l.hall],
    ] },
    { title: c.photographers, links: [['/user/auth/signup?userType=Photographer', l.join], ['/user/photographer-guide', l.guide]] },
    { title: c.company, links: [['/user/about', l.about], ['/user/contact_us', l.contact], ['https://www.amoriaglobal.com/', l.blog], ['/user/donations', l.donations]] },
    { title: c.support, links: [['/user/help-center', l.help], ['/user/trust-safety', l.trust], ['/user/privacy-policy', l.privacy], ['/user/terms-of-service', l.terms], ['/user/delete-account', l.remove]] },
  ];

  return (
    <footer className="ft" data-no-translate="">
      <div className="ft-in">
        <div className="ft-first">
          <News />
          <div className="ft-app">
            <h2>{c.app}</h2>
            <StoreBadges size="lg" />
          </div>
        </div>

        <nav className="ft-links" aria-label={c.label}>
          {columns.map((col) => (
            <div key={col.title}>
              <h2>{col.title}</h2>
              <ul>{col.links.map(([href, name]) => <li key={href}><a href={href}>{name}</a></li>)}</ul>
            </div>
          ))}
          <div className="ft-talk">
            <h2>{c.talk}</h2>
            <a href={`tel:${CONTACT.phone.replace(/ /g, '')}`}>{CONTACT.phone}</a>
            <address>{CONTACT.street}, {CONTACT.city}, Rwanda</address>
            <ul className="ft-social" aria-label={c.follow}>
              {SOCIAL.map((s) => <li key={s.label}><a href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label}><s.icon aria-hidden="true" /></a></li>)}
            </ul>
          </div>
        </nav>

        <div className="ft-low">
          <p>© {new Date().getFullYear()} Amoria Connekyt. {c.rights}</p>
          <p>{c.pay} <b>MTN MoMo</b>, <b>Airtel Money</b>, <b>{c.card}</b></p>
          <p>{c.made}</p>
        </div>
      </div>
      {/* The name, as wide as the page. It comes into focus as the page ends. */}
      <Link href="/" className="ft-name" aria-label="Connekyt" prefetch={false}><span aria-hidden="true">Connekyt</span></Link>
    </footer>
  );
}

function News() {
  const { footer: c } = useSiteCopy();
  const { success, error, warning, isOnline } = useToast();
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || state === 'busy') return;
    if (!isOnline) { warning(c.offline); return; }
    setState('busy');
    const res = await newsletterSubscribe({ email: email.trim() }).catch(() => null);
    if (res?.success) { success(c.ok); setEmail(''); setState('done'); } else { error(res?.error || c.fail); setState('idle'); }
  };

  return (
    <form className="ft-news" onSubmit={send}>
      <h2>{c.news}</h2>
      <p id="ft-news-line">{state === 'done' ? c.ok : c.newsLine}</p>
      <div className="ft-field">
        <input type="email" required autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); if (state === 'done') setState('idle'); }} placeholder={c.email} aria-label={c.email} aria-describedby="ft-news-line" />
        <button type="submit" disabled={state === 'busy'}>{state === 'busy' ? c.subscribing : c.subscribe}</button>
      </div>
    </form>
  );
}
