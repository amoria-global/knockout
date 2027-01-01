import type { Other } from '@/lib/i18n/paths';
import GuidePage, { guideMetadata } from '../../../guide/server';

type Params = { params: Promise<{ lang: string }> };
export const generateMetadata = async ({ params }: Params) => guideMetadata((await params).lang as Other);
export default async function Page({ params }: Params) { return <GuidePage locale={(await params).lang as Other} />; }
