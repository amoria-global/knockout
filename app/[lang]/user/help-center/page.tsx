import type { Other } from '@/lib/i18n/paths';
import { CenterPage, centerMetadata } from '../../../help/server';

type Params = { params: Promise<{ lang: string }> };
export const generateMetadata = async ({ params }: Params) => centerMetadata((await params).lang as Other);
export default async function Page({ params }: Params) { return <CenterPage locale={(await params).lang as Other} />; }
