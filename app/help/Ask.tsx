'use client';
import { localPath } from '@/lib/i18n/paths';
import { CONTACT } from '@/lib/seo/facts';
import { useL } from '../features/words/use';
import Title from '../landing/Title';
import { HELP_COPY } from './copy';

/** The way to a person, at the end of every help page. */
export default function Ask() {
  const l = useL(), c = HELP_COPY[l];
  return (
    <section className="hq-ask" aria-labelledby="hq-ask">
      <div className="ln-in"><div><Title id="hq-ask" text={c.ask} /><p>{c.askLine}</p></div><p><a className="ln-btn ln-btn-pink" href={localPath('/user/contact_us', l)}>{c.write}</a><a className="ln-btn ln-btn-line" href="https://wa.me/250788437347" target="_blank" rel="noopener noreferrer">WhatsApp</a><a className="ln-btn ln-btn-line" href={`tel:${CONTACT.phone.replace(/ /g, '')}`}>{CONTACT.phone}</a></p></div>
    </section>
  );
}
