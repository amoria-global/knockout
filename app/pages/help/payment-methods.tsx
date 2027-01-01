'use client';

import { useEffect, useMemo, useState } from 'react';
import { localPath } from '@/lib/i18n/paths';
import { usePaymentOptions } from '@/lib/payments/usePaymentOptions';
import { CONTACT } from '@/lib/seo/facts';
import { THEME_SCRIPT, useThemedPage } from '@/lib/theme/theme';
import Footer from '../../components/footer';
import Navbar from '../../components/navbar';
import { PayCard } from '../../components/PayCards';
import Title from '../../landing/Title';
import { useLanguage } from '../../providers/LanguageProvider';
import { CHECKOUT, PAY_COPY } from './paymentMethodsCopy';
import '../../components/sizes.css';
import '../../styles/base.css';
import './paymentMethods.css';

const LOGO: Record<string, string> = { mtn: '/landing/pay-momo.webp', airtel: '/landing/pay-airtel.webp', mpesa: '/mpesa.svg', orange: '/orange.svg', tigo: '/pay/mixx-tz.webp', zamtel: '/pay/zamtel.webp', halotel: '/pay/halopesa.webp', free: '/pay/mixx-sn.webp' };

/**
 * What the checkout takes, and nothing else. The networks of a country come from the address the checkout itself asks
 * (usePaymentOptions), so this page cannot promise a way to pay that is not there; CHECKOUT is only what stands until the answer comes.
 */
export default function PaymentMethodsHelp() {
  useThemedPage();
  const { locale } = useLanguage();
  const c = PAY_COPY[locale as keyof typeof PAY_COPY] ?? PAY_COPY.en;
  const [country, setCountry] = useState('RW');
  const [asked, setAsked] = useState(false);
  useEffect(() => setAsked(true), []);
  const { options, loading } = usePaymentOptions(asked ? country : null);
  const known = CHECKOUT[country], now = options?.country === country ? options : null;
  const nets = now ? now.operators.filter((o) => o.type !== 'CARD').map((o) => ({ name: o.name, icon: o.iconKey })) : known.nets, cur = now?.currency ?? known.cur;
  const names = useMemo(() => { try { const d = new Intl.DisplayNames([locale], { type: 'region' }); return (x: string) => d.of(x) ?? x; } catch { return (x: string) => x; } }, [locale]);

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Navbar themed />
      <main className="ln hp" data-no-translate="">
        <section className="hp-top" aria-labelledby="hp-title">
          <div className="ln-in">
            <div>
              <p><a className="ln-text" href={localPath('/user/help-center', locale)}>{c.back}</a></p>
              <Title as="h1" id="hp-title" text={c.title} />
              <p className="hp-line">{c.line}</p>
              <ul className="hp-cards" aria-label={c.cardsLabel}>{(['momo', 'airtel', 'visa', 'mastercard'] as const).map((w) => <li key={w}><PayCard way={w} /></li>)}</ul>
            </div>
            <figure><img src="/help/paying.webp" alt={c.photo} width={1000} height={1379} fetchPriority="high" /></figure>
          </div>
        </section>

        <section className="hp-where ln-dots" aria-labelledby="hp-momo">
          <div className="ln-in">
            <Title id="hp-momo" text={c.momo} />
            <p className="hp-line">{c.momoLine}</p>
            <div className="ln-chips" role="group" aria-label={c.pick}>
              {Object.keys(CHECKOUT).map((k) => <button key={k} type="button" className="ln-chip" aria-pressed={k === country} onClick={() => setCountry(k)}>{names(k)}</button>)}
            </div>
            <div className="hp-nets" aria-live="polite" aria-busy={loading || undefined}>
              <p><b>{names(country)}</b> {c.paysIn(cur)}</p>
              <ul>{nets.map((n) => <li key={n.name}>{LOGO[n.icon] ? <img src={LOGO[n.icon]} alt="" width={56} height={44} /> : <i aria-hidden="true">{n.name[0]}</i>}<b>{n.name}</b></li>)}
                <li className="hp-plus"><span aria-hidden="true"><PayCard way="visa" /><PayCard way="mastercard" /></span><b>{c.andCard}</b></li></ul>
            </div>
            <p className="ln-fine">{c.elsewhere}</p>
          </div>
        </section>

        <section className="hp-how" aria-labelledby="hp-how">
          <div className="ln-in">
            <Title id="hp-how" text={c.how} />
            <div className="hp-two">{[c.byMomo, c.byCard].map((w) => <div key={w.name}><h3>{w.name}</h3><ol>{w.steps.map((s) => <li key={s}>{s}</li>)}</ol></div>)}</div>
          </div>
        </section>

        <section className="hp-stuck" aria-labelledby="hp-stuck">
          <div className="ln-in">
            <Title id="hp-stuck" text={c.stuck} />
            <div className="ln-faq">{c.help.map((h) => <details key={h.q} name="hp"><summary>{h.q}</summary><p>{h.a}</p></details>)}</div>
            <p className="ln-after"><a href={`tel:${CONTACT.phone.replace(/ /g, '')}`}>{c.call} {CONTACT.phone}</a><a href="/#pay">{c.held}</a><a href="/user/privacy-policy">{c.privacy}</a></p>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
