'use client';

import { usePathname } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { FaFacebookF, FaInstagram, FaLinkedinIn, FaXTwitter } from 'react-icons/fa6';
import { newsletterSubscribe } from '@/lib/APIs/public';
import { useToast } from '@/lib/notifications/ToastProvider';
import { CONTACT } from '@/lib/seo/facts';
import { barePath, localPath } from '@/lib/i18n/paths';
import { useLanguage } from '../providers/LanguageProvider';
import { useSiteCopy } from './siteCopy';
import PayCards from './PayCards';
import { StoreBadges } from './StoreBadges';
import './sizes.css';
import './footer.css';
import './nightBar.css';

const SOCIAL = [
  { icon: FaInstagram, href: 'https://www.instagram.com/connekyt/', label: 'Instagram' },
  { icon: FaXTwitter, href: 'https://x.com/connekyt', label: 'X' },
  { icon: FaLinkedinIn, href: 'https://www.linkedin.com/in/amoria-connekyt-b73b013b9/', label: 'LinkedIn' },
  { icon: FaFacebookF, href: 'https://www.facebook.com/search/top?q=connekyt', label: 'Facebook' },
];

/** The end of every page: news and contact in one card, then the site's links in plain columns. */
export default function Footer() {
  const { footer: c, nav } = useSiteCopy();
  const { locale } = useLanguage();
  const pathname = usePathname() ?? '';
  const l = c.links;
  const columns: { title: string; links: [string, string][] }[] = [
    { title: c.clients, links: [
      ['/user/find-my-photos', l.find], ['/user/photographers', l.book], ['/user/events', l.events], ['/explore', l.explore],
      // On the home page a step down the page, from anywhere else the way there.
      [barePath(pathname) === '/' ? '#how-it-works' : '/#how-it-works', l.how], ['/user/hall-of-fame', l.hall],
    ] },
    { title: c.photographers, links: [['/user/auth/signup?userType=Photographer', l.join], ['/user/photographer-guide', l.guide]] },
    { title: c.company, links: [[localPath('/features', locale), nav.links.features], ['/user/about', l.about], ['/user/contact_us', l.contact], ['https://www.amoriaglobal.com/', l.blog], ['/user/donations', l.donations]] },
    { title: c.support, links: [['/user/help-center', l.help], ['/user/trust-safety', l.trust], ['/user/privacy-policy', l.privacy], ['/user/terms-of-service', l.terms], ['/user/delete-account', l.remove]] },
  ];

  return (
    <footer className="ft" data-no-translate="">
      <div className="ft-in">
        <div className="ft-card">
          <News />
          <div className="ft-talk">
            <h2>{c.talk}</h2>
            <div>
              <p><a href={`tel:${CONTACT.phone.replace(/ /g, '')}`}>{CONTACT.phone}</a></p>
              <address>{CONTACT.street}<br />{CONTACT.city}, Rwanda</address>
            </div>
            <ul className="ft-social" aria-label={c.follow}>
              {SOCIAL.map((x) => <li key={x.label}><a href={x.href} target="_blank" rel="noopener noreferrer" aria-label={x.label}><x.icon aria-hidden="true" /></a></li>)}
            </ul>
          </div>
        </div>
        <nav className="ft-mid" aria-label={c.label}>
          <div className="ft-brand">
            <a className="ft-logo" href="/"><img src="/logo-192.png" alt="" width={34} height={34} loading="lazy" />Connekyt</a>
            <p>{c.tagline}</p>
            <StoreBadges size="sm" />
            <p className="ft-thanks">{c.thanks}</p>
          </div>
          {columns.map((p) => (
            <div key={p.title} className="ft-col">
              <h2>{p.title}</h2>
              <ul>{p.links.map(([href, name]) => <li key={href}><a href={href}>{name}</a></li>)}</ul>
            </div>
          ))}
        </nav>
        <div className="ft-low">
          <p>© {new Date().getFullYear()} Connekyt. {c.rights}</p>
          <div className="ft-pay"><span>{c.pay}</span><PayCards /></div>
          <p>{c.made}</p>
        </div>
      </div>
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
      <p id="ft-news-line" role="status">{state === 'done' ? c.ok : c.newsLine}</p>
      <div className="ft-row">
        <input type="email" required autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); if (state === 'done') setState('idle'); }} placeholder={c.email} aria-label={c.email} aria-describedby="ft-news-line" />
        <button type="submit" disabled={state === 'busy'}>{state === 'busy' ? c.subscribing : c.subscribe}</button>
      </div>
    </form>
  );
}
