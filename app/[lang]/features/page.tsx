import type { Other } from '@/lib/i18n/paths';
import { HubPage, hubMetadata } from '../../features/server';

type Params = { params: Promise<{ lang: string }> };
export const generateMetadata = async ({ params }: Params) => hubMetadata((await params).lang as Other);
export default async function Page({ params }: Params) { return <HubPage locale={(await params).lang as Other} />; }
