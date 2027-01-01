import type { Other } from '@/lib/i18n/paths';
import GivePage, { giveMetadata } from '../../../give/server';

type Params = { params: Promise<{ lang: string }> };
export const generateMetadata = async ({ params }: Params) => giveMetadata((await params).lang as Other);
export default async function Page({ params }: Params) { return <GivePage locale={(await params).lang as Other} />; }
