import { FeaturePage, featureMetadata, featureSlugs } from '../server';

export const revalidate = 600;
export const dynamicParams = false;
export const generateStaticParams = featureSlugs;
type Params = { params: Promise<{ slug: string }> };
export const generateMetadata = async ({ params }: Params) => featureMetadata((await params).slug, 'en');
export default async function Page({ params }: Params) { return <FeaturePage slug={(await params).slug} locale="en" />; }
