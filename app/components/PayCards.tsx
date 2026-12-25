import { SiVisa } from 'react-icons/si';
import './payCards.css';

/**
 * The ways to pay as four small cards, each in its brand's own colour with its own logo. Drawn as pictures, so they are sharp at any size
 * and fit inside other drawings too. Each one still says its name to a screen reader.
 */
const WAYS = { momo: 'MTN MoMo', airtel: 'Airtel Money', visa: 'Visa', mastercard: 'Mastercard' } as const;
export type Way = keyof typeof WAYS;
export const PAY_WAYS = Object.keys(WAYS) as Way[];
const GROUND: Record<Way, string> = { momo: '#FFCB05', airtel: '#ED1B24', visa: '#1434CB', mastercard: '#1B1B1D' };

export function PayCard({ way, ...at }: { way: Way; x?: number; y?: number; width?: number; height?: number }) {
  return (
    <svg className="pm-card" viewBox="0 0 96 60" role="img" aria-label={WAYS[way]} {...at}>
      <rect width="96" height="60" rx="8" fill={GROUND[way]} />
      {way === 'momo' && <image href="/landing/pay-momo.webp" x="26" y="6" width="44" height="48" preserveAspectRatio="xMidYMid meet" />}
      {way === 'airtel' && <image href="/landing/pay-airtel.webp" x="25" y="6" width="46" height="48" preserveAspectRatio="xMidYMid meet" />}
      {way === 'visa' && <SiVisa x="17" y="-1" size={62} color="#fff" aria-hidden="true" />}
      {way === 'mastercard' && (
        <g>
          <circle cx="38.5" cy="30" r="16" fill="#EB001B" />
          <circle cx="57.5" cy="30" r="16" fill="#F79E1B" />
          <path d="M48 17.13a16 16 0 0 1 0 25.74a16 16 0 0 1 0-25.74z" fill="#FF5F00" />
        </g>
      )}
      {/* Light across the card, and the thin bright edge real plastic has. */}
      <path d="M8 0H62L30 60H8a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8z" fill="#fff" opacity=".11" />
      <rect x=".6" y=".6" width="94.8" height="58.8" rx="7.4" fill="none" stroke="#fff" strokeOpacity=".3" strokeWidth="1.2" />
    </svg>
  );
}

/** {@code hand}: dealt out like playing cards. {@code row}: small and straight, for the end of a line. */
export default function PayCards({ look = 'row' }: { look?: 'row' | 'hand' }) {
  return <ul className={`pm pm-${look}`}>{PAY_WAYS.map((way) => <li key={way}><PayCard way={way} /></li>)}</ul>;
}
