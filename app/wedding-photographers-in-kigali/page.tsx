import type { Metadata } from 'next';
import { scriptJson } from '@/lib/seo/safeHtml';
import { SITE_URL, staticPageMetadata } from '@/lib/seo/seo';
import { rwf, TOWN } from './copy';
import { fetchKigali } from './data';
import Town from './Town';

const PATH = '/wedding-photographers-in-kigali';
export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  const d = await fetchKigali();
  return staticPageMetadata({
    title: 'Wedding Photographers in Kigali: Prices and Real Work',
    description: d?.low ? `Compare ${d.total} approved wedding photographers in Kigali by their own work. Starting prices from ${rwf(d.low)}, half of them ${rwf(d.middle)} or less.` : TOWN.en.lineBare,
    path: PATH,
  });
}

export default async function Page() {
  const d = await fetchKigali();
  const abs = (href: string) => `${SITE_URL}${href}`;
  const item = (name: string, url: string, i: number) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(url) });
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'BreadcrumbList', itemListElement: [item('Photographers', '/user/photographers', 0), item('Wedding photographers in Kigali', PATH, 1)] },
      ...(d ? [{ '@type': 'ItemList', name: 'Wedding photographers in Kigali', numberOfItems: d.people.length, itemListElement: d.people.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.name, url: abs(p.href) })) }] : []),
      { '@type': 'FAQPage', mainEntity: TOWN.en.questions(d?.total ?? 0, d?.low ? rwf(d.low) : '', d?.middle ? rwf(d.middle) : '').map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: scriptJson(ld) }} />
      <Town data={d} />
    </>
  );
}
