import type { Other } from '@/lib/i18n/paths';
import { FeaturePage, featureMetadata, featureSlugs } from '../../../features/server';

export const revalidate = 600;
export const dynamicParams = false;
export const generateStaticParams = featureSlugs;
type Params = { params: Promise<{ lang: string; slug: string }> };
export const generateMetadata = async ({ params }: Params) => { const { lang, slug } = await params; return featureMetadata(slug, lang as Other); };
export default async function Page({ params }: Params) { const { lang, slug } = await params; return <FeaturePage slug={slug} locale={lang as Other} />; }
