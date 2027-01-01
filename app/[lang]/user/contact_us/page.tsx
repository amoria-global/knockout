import type { Other } from '@/lib/i18n/paths';
import ContactPage, { contactMetadata } from '../../../contact/server';

type Params = { params: Promise<{ lang: string }> };
export const generateMetadata = async ({ params }: Params) => contactMetadata((await params).lang as Other);
export default async function Page({ params }: Params) { return <ContactPage locale={(await params).lang as Other} />; }
