'use client';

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

/**
 * The end of the celebration: a photographer's light table with the day's prints laid out on it. Each print is a group of links under its
 * picture, and beside them lies a postcard for the newsletter and our address.
 */
export default function Footer() {
  const { footer: c } = useSiteCopy();
  const pathname = usePathname() ?? '';
  const l = c.links;
  const prints: { title: string; pic: string; links: [string, string][] }[] = [
    { title: c.clients, pic: 'w0036', links: [
      ['/user/find-my-photos', l.find], ['/user/photographers', l.book], ['/user/events', l.events], ['/explore', l.explore],
      ...(HAS_HOW.has(pathname) ? [['#how-it-works', l.how] as [string, string]] : []), ['/user/hall-of-fame', l.hall],
    ] },
    { title: c.photographers, pic: 'wp1', links: [['/user/auth/signup?userType=Photographer', l.join], ['/user/photographer-guide', l.guide]] },
    { title: c.company, pic: 'wb4', links: [['/user/about', l.about], ['/user/contact_us', l.contact], ['https://www.amoriaglobal.com/', l.blog], ['/user/donations', l.donations]] },
    { title: c.support, pic: 'w0340', links: [['/user/help-center', l.help], ['/user/trust-safety', l.trust], ['/user/privacy-policy', l.privacy], ['/user/terms-of-service', l.terms], ['/user/delete-account', l.remove]] },
  ];
  const [before, signed] = c.bye.split('*');

  return (
    <footer className="ft" data-no-translate="">
      <div className="ft-table">
        <div className="ft-bye">
          <p className="ft-murakoze" aria-hidden="true">Murakoze</p>
          <h2>{before}<em>{signed}</em></h2>
          <StoreBadges size="md" />
        </div>
        <Postcard />
        <nav className="ft-prints" aria-label={c.label}>
          {prints.map((p) => (
            <section key={p.title} className="ft-print">
              <img src={`/landing/${p.pic}.webp`} alt="" width={330} height={440} loading="lazy" decoding="async" />
              <h3>{p.title}</h3>
              <ul>{p.links.map(([href, name]) => <li key={href}><a href={href}>{name}</a></li>)}</ul>
            </section>
          ))}
        </nav>
      </div>
      <div className="ft-low">
        <p>© {new Date().getFullYear()} Amoria Connekyt. {c.rights}</p>
        <p>{c.pay} <b>MTN MoMo</b>, <b>Airtel Money</b>, <b>{c.card}</b></p>
        <p>{c.made}</p>
      </div>
    </footer>
  );
}

function Postcard() {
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
    <div className="ft-card">
      <form onSubmit={send}>
        <h3>{c.news}</h3>
        <p id="ft-news-line">{state === 'done' ? c.ok : c.newsLine}</p>
        <input type="email" required autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); if (state === 'done') setState('idle'); }} placeholder={c.email} aria-label={c.email} aria-describedby="ft-news-line" />
        <button type="submit" disabled={state === 'busy'}>{state === 'busy' ? c.subscribing : c.subscribe}</button>
      </form>
      <div className="ft-to">
        <span className="ft-stamp" aria-hidden="true"><img src="/logo-192.png" alt="" width={44} height={44} /></span>
        <h3>{c.talk}</h3>
        <a href={`tel:${CONTACT.phone.replace(/ /g, '')}`}>{CONTACT.phone}</a>
        <address>{CONTACT.street}<br />{CONTACT.city}, Rwanda</address>
        <ul aria-label={c.follow}>
          {SOCIAL.map((s) => <li key={s.label}><a href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label}><s.icon aria-hidden="true" /></a></li>)}
        </ul>
      </div>
    </div>
  );
}
