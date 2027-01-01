import type { Other } from '@/lib/i18n/paths';
import { waysMetadata } from '../../../../help/server';
import PaymentMethodsHelp from '../../../../pages/help/payment-methods';

export const generateMetadata = async ({ params }: { params: Promise<{ lang: string }> }) => waysMetadata((await params).lang as Other);
export default function Page() { return <PaymentMethodsHelp />; }
