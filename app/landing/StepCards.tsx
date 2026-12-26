import type { ReactNode } from 'react';
import { PayCard } from '../components/PayCards';

/**
 * What each step of a booking payment looks like, as a hand of four cards the size of the payment cards. Only real things: photographs and
 * the marks of the companies themselves. They picture the words beside them, so they are hidden from screen readers.
 */
export type StepHand = 'agree' | 'held' | 'delivered' | 'released';

const Photo = ({ name }: { name: string }) => <img src={`/landing/step-${name}.webp`} alt="" width={288} height={180} loading="lazy" decoding="async" />;

/** Our own card, made like the others: the ground, the mark, the light and the edge. */
const Ours = () => (
  <svg className="pm-card" viewBox="0 0 96 60">
    <rect width="96" height="60" rx="8" fill="#fff" />
    <image href="/logo-192.png" x="9" y="19" width="22" height="22" preserveAspectRatio="xMidYMid meet" />
    <text x="34" y="36.4" fontSize="17" fontWeight="700" letterSpacing="-.3" textLength="53" lengthAdjust="spacingAndGlyphs" fill="#0b1530">Connekyt</text>
    <path d="M8 0H62L30 60H8a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8z" fill="#083A85" opacity=".05" />
    <rect x=".6" y=".6" width="94.8" height="58.8" rx="7.4" fill="none" stroke="#083A85" strokeOpacity=".22" strokeWidth="1.2" />
  </svg>
);

const HANDS: Record<StepHand, ReactNode[]> = {
  // The photographer, the day, the request and the handshake.
  agree: [<Photo key="1" name="photographer" />, <Photo key="2" name="calendar" />, <Photo key="3" name="phone" />, <Photo key="4" name="handshake" />],
  // The first part goes to the photographer; the rest is locked away with us.
  held: [<Photo key="1" name="first-part" />, <Photo key="2" name="vault" />, <Photo key="3" name="padlock" />, <Ours key="4" />],
  // One wedding, the same bride who stands in the lens.
  delivered: [<Photo key="1" name="photo-1" />, <Photo key="2" name="photo-2" />, <Photo key="3" name="photo-3" />, <Photo key="4" name="photo-4" />],
  // From us, by the ways photographers are paid out in their dashboard, to the photographer.
  released: [<Ours key="1" />, <PayCard key="2" way="momo" />, <PayCard key="3" way="airtel" />, <Photo key="4" name="paid" />],
};

export default function StepCards({ step }: { step: StepHand }) {
  return <ul className="pm pm-hand" aria-hidden="true">{HANDS[step].map((card, i) => <li key={i}>{card}</li>)}</ul>;
}
