import type { Other } from '@/lib/i18n/paths';
import HallPage, { hallMetadata } from '../../../hall/server';

type Params = { params: Promise<{ lang: string }> };
export const generateMetadata = async ({ params }: Params) => hallMetadata((await params).lang as Other);
export default async function Page({ params }: Params) { return <HallPage locale={(await params).lang as Other} />; }
