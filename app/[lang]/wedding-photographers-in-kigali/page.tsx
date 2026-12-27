import type { Other } from '@/lib/i18n/paths';
import KigaliPage, { kigaliMetadata } from '../../wedding-photographers-in-kigali/KigaliPage';

export const revalidate = 600;
type Params = { params: Promise<{ lang: string }> };
export const generateMetadata = async ({ params }: Params) => kigaliMetadata((await params).lang as Other);
export default async function Page({ params }: Params) { return <KigaliPage locale={(await params).lang as Other} />; }
