import type { RevokeOutcome } from '@/lib/APIs/events/revoke-unpaid/route';

/**
 * What the booking says when its payment window has gone without a payment. "Try again" is only written once the server has taken the
 * unpaid booking back: then no prompt is left on a phone and nobody can pay twice. When the server refused, or could not be reached,
 * the money may be on its way (docs/PAYMENTS.md, rule 2).
 */
export function afterPayment(outcome: RevokeOutcome, error?: string): string {
  if (outcome === 'prompt-live') return 'Your payment may still be waiting on your phone. If you approve it, your booking will complete. Check your email in a few minutes before trying again.';
  if (outcome === 'failed') return 'We could not check your payment. Look at your phone and your email first, and do not pay again if you approved it.';
  if (!error) return 'Payment was not completed. Please try again.';
  return `Payment failed: ${error.replace(/\s*Please try again\.?$/, '').replace(/\.$/, '')}. Please try again.`;
}
