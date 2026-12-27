import type { ReactNode } from 'react';
import { OTHER } from '@/lib/i18n/paths';

/** /fr and /es, and nothing else: any other first word is a page that does not exist. */
export const dynamicParams = false;
export const generateStaticParams = () => OTHER.map((lang) => ({ lang }));

/** The words come from LanguageProvider, which reads the language from the address. This only tells the browser which one it is. */
export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: `document.documentElement.lang=${JSON.stringify(lang === 'es' ? 'es' : 'fr')}` }} />
      {children}
    </>
  );
}
