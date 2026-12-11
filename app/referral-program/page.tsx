import { permanentRedirect } from 'next/navigation';

/** The referral policy is a section of the Terms of Service, not a page of its own. Old links land on it. */
export default function ReferralProgramPage(): never {
  permanentRedirect('/user/terms-of-service#referral-program');
}
