import { FAQ, FAQ_JSONLD, FEATURES, SUMMARY } from '@/lib/seo/facts';
import { scriptJson } from '@/lib/seo/safeHtml';
import type { PhotographerFilterOptions } from '@/lib/APIs/public/get-photographers/route';

/**
 * What Connekyt is and does, in words, sent with the page itself. Search engines and AI answers quote this, and so can a visitor who
 * just wants to know. The counts are the real ones of the moment, and are left out when they cannot be read.
 */
export default function AtAGlance({ live }: { live: PhotographerFilterOptions | null }) {
  const counts = live?.total ? [
    { value: String(live.total), label: 'approved photographers and videographers' },
    { value: String(live.locations.length), label: 'towns covered' },
    { value: String(live.categories.length), label: 'kinds of photography' },
  ].filter((c) => c.value !== '0') : [];
  return (
    <section className="glance" aria-labelledby="glance-title">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: scriptJson(FAQ_JSONLD) }} />
      <style>{`
        .glance { background: #f7f9fc; padding: clamp(56px, 8vw, 104px) 20px; color: #334155; }
        .glance-in { max-width: 1120px; margin: 0 auto; }
        .glance h2 { color: #083A85; font-size: clamp(28px, 4vw, 42px); line-height: 1.15; font-weight: 700; margin: 0 0 14px; letter-spacing: -0.01em; }
        .glance-sum { font-size: clamp(16px, 1.6vw, 19px); line-height: 1.65; max-width: 760px; margin: 0; }
        .glance-counts { display: flex; flex-wrap: wrap; gap: 14px 48px; margin: 34px 0 0; padding: 0; list-style: none; }
        .glance-counts b { display: block; color: #083A85; font-size: 34px; line-height: 1.1; }
        .glance-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 34px 44px; margin: 48px 0 0; }
        .glance-grid h3 { color: #0f172a; font-size: 19px; font-weight: 700; margin: 0 0 6px; }
        .glance-grid p { font-size: 16px; line-height: 1.6; margin: 0; }
        .glance-faq { margin: 64px 0 0; max-width: 800px; }
        .glance-faq h3 { color: #083A85; font-size: 26px; font-weight: 700; margin: 0 0 10px; }
        .glance details { border-bottom: 1px solid #dbe3ee; }
        .glance summary { cursor: pointer; padding: 16px 0; font-size: 17px; font-weight: 700; color: #0f172a; min-height: 44px; }
        .glance summary:focus-visible { outline: 3px solid #F20C8F; outline-offset: 3px; border-radius: 4px; }
        .glance details p { margin: 0 0 18px; font-size: 16px; line-height: 1.65; }
      `}</style>
      <div className="glance-in">
        <h2 id="glance-title">Connekyt at a glance</h2>
        <p className="glance-sum">{SUMMARY}</p>
        {counts.length > 0 && (
          <ul className="glance-counts">
            {counts.map((c) => <li key={c.label}><b>{c.value}</b> {c.label}</li>)}
          </ul>
        )}
        <div className="glance-grid">
          {FEATURES.map((f) => <div key={f.title}><h3>{f.title}</h3><p>{f.text}</p></div>)}
        </div>
        <div className="glance-faq">
          <h3>Questions people ask</h3>
          {FAQ.map(({ q, a }) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
      </div>
    </section>
  );
}
