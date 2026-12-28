import PaymentMethodsHelp from '../../../pages/help/payment-methods';
import { staticPageMetadata } from "@/lib/seo/seo";

export const metadata = staticPageMetadata({
  title: "Payment Methods",
  description: "Pay on Connekyt with Mobile Money in 13 African countries, or with Visa and Mastercard anywhere. See the networks in your country.",
  path: "/user/help/payment-methods",
});

export default function PaymentMethodsHelpPage() {
  return <PaymentMethodsHelp />;
}
