/**
 * Maps a PawaPay operator `iconKey` to a /public logo asset, with a
 * graceful fallback so the payment UI never shows a broken image.
 *
 * Shared by XentriPayModal and PaymentMethodPicker so the operator
 * tiles render the same real logos (MoMo, Airtel, M-Pesa, …) instead
 * of a phone emoji. Zamtel, Halotel and Free are tiles with the name, not their logos: we have no files from them. Operators we don't yet ship a brand asset for fall
 * back to a clean generic mobile-money icon (never a 404).
 */

export const GENERIC_OPERATOR_ICON = '/mobile-money.svg';
export const CARD_ICON = '/cards.png';

export function iconForOperator(iconKey: string): string {
  switch ((iconKey || '').toLowerCase()) {
    case 'mtn': return '/mtn.png';
    case 'airtel': return '/airtel.png';
    case 'mpesa': return '/mpesa.svg';
    case 'vodafone': return '/vodafone.svg';
    case 'orange': return '/orange.svg';
    case 'free': return '/free.svg';
    case 'tigo': return '/tigo.svg';
    case 'zamtel': return '/zamtel.svg';
    case 'halotel': return '/halotel.svg';
    case 'card': return CARD_ICON;
    default: return GENERIC_OPERATOR_ICON;
  }
}

/**
 * <img onError> handler — swaps a missing operator logo for the generic
 * mobile-money icon exactly once (guards against an infinite loop if the
 * fallback itself were ever missing).
 */
export function handleLogoError(e: React.SyntheticEvent<HTMLImageElement>): void {
  const img = e.currentTarget;
  if (img.dataset.fallback === '1') return;
  img.dataset.fallback = '1';
  img.src = GENERIC_OPERATOR_ICON;
}
