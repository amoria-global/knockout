import type { ReactNode } from 'react';

/**
 * What each step of a booking payment looks like, as a hand of four cards the size of the payment cards. They repeat the words beside them,
 * so they are pictures only. Every hand tells its step from left to right.
 */
export type StepHand = 'agree' | 'held' | 'delivered' | 'released';

/** The card itself: its colour, its picture, and the light and edge that the payment cards have too. */
function Card({ from, to, id, children }: { from: string; to: string; id: string; children: ReactNode }) {
  return (
    <svg className="pm-card" viewBox="0 0 96 60" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={from} /><stop offset="1" stopColor={to} /></linearGradient></defs>
      <rect width="96" height="60" rx="8" fill={`url(#${id})`} />
      {children}
      <path d="M8 0H62L30 60H8a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8z" fill="#fff" opacity=".1" />
      <rect x=".6" y=".6" width="94.8" height="58.8" rx="7.4" fill="none" stroke="#fff" strokeOpacity=".32" strokeWidth="1.2" />
    </svg>
  );
}
const Coin = ({ x, y, r = 11, className }: { x: number; y: number; r?: number; className?: string }) => (
  <g className={className}><g transform={`translate(${x} ${y})`}>
    <circle r={r} fill="#D98A06" /><circle r={r} cy="-1.4" fill="#FFC928" /><circle r={r * 0.72} cy="-1.4" fill="none" stroke="#E79F0C" strokeWidth="1.4" />
    <path d={`M${-r * 0.3} ${-1.4 + r * 0.02}l${r * 0.22} ${r * 0.26}l${r * 0.42} ${-r * 0.52}`} fill="none" stroke="#A86400" strokeWidth={r * 0.17} strokeLinecap="round" strokeLinejoin="round" />
  </g></g>
);
const Tick = ({ x, y, r = 8, fill = '#19A463' }: { x: number; y: number; r?: number; fill?: string }) => (
  <g transform={`translate(${x} ${y})`}><circle r={r} fill={fill} stroke="#fff" strokeWidth="1.8" /><path className="sk-tick" pathLength="1" d={`M${-r * 0.42} 0l${r * 0.3} ${r * 0.34}l${r * 0.56} ${-r * 0.66}`} fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></g>
);
const Camera = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-7 -13h14l3 5h-20z" fill="#0d1730" /><rect x="-19" y="-9" width="38" height="25" rx="4.5" fill="#1b2a4d" /><path d="M-19 -3.5h38" stroke="#324674" strokeWidth="1.4" />
    <circle cy="4" r="9.6" fill="#e9eef8" /><circle cy="4" r="7.4" fill="#0b1226" /><circle cy="4" r="4.4" fill="#2f63c4" /><circle cx="-1.8" cy="2.2" r="1.7" fill="#cfe4ff" /><circle cx="14" cy="-5.8" r="1.7" fill="#ff5cae" />
  </g>
);

const HANDS: Record<StepHand, ReactNode[]> = {
  // A package, a day, the request on its way, and two people who shake on it.
  agree: [
    <Card key="p" id="sk-a1" from="#FF5CA8" to="#B8046A">
      <rect x="16" y="11" width="64" height="38" rx="4" fill="#fff" /><rect x="16" y="11" width="24" height="38" rx="4" fill="#FFD9EA" /><Camera x={28} y={29} s={0.5} />
      <path d="M46 20h26M46 27h19M46 34h22" stroke="#C9D2E0" strokeWidth="3" strokeLinecap="round" /><rect x="46" y="39.5" width="17" height="5" rx="2.5" fill="#E00B84" /><Tick x={79} y={13} r={7} />
    </Card>,
    <Card key="d" id="sk-a2" from="#4B8DF8" to="#1746A8">
      <rect x="24" y="12" width="48" height="39" rx="4" fill="#fff" /><path d="M24 16a4 4 0 0 1 4-4h40a4 4 0 0 1 4 4v6H24z" fill="#D40029" /><path d="M34 8v8M62 8v8" stroke="#dfe7f5" strokeWidth="3" strokeLinecap="round" />
      {[0, 1, 2].map((r) => [0, 1, 2, 3, 4].map((c) => <rect key={`${r}${c}`} x={29 + c * 8.1} y={26.5 + r * 7.6} width="5.4" height="5" rx="1.2" fill="#D5DDEA" />))}
      <circle className="sk-day" cx="55.9" cy="36.6" r="6.6" fill="#E00B84" /><path className="sk-tick" pathLength="1" d="M53 36.8l2.1 2.2 3.9-4.6" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Card>,
    <Card key="s" id="sk-a3" from="#7B5BF0" to="#3A1F9C">
      <path d="M10 48c14 2 24-3 29-14" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="2" strokeLinecap="round" strokeDasharray=".1 5" />
      <g className="sk-plane"><path d="M35 31 80 12 64 49 53 38z" fill="#fff" /><path d="M80 12 53 38l-1 12 6.8-6.6" fill="#BFC9F5" /><path d="M80 12 53 38 35 31z" fill="#EEF1FF" /></g>
    </Card>,
    <Card key="h" id="sk-a4" from="#23C27B" to="#0A7A4A">
      <path d="M0 21l13-6 15 27-13 8L0 44z" fill="#083A85" /><path d="M96 21l-13-6-15 27 13 8 15-6z" fill="#14181f" /><path d="M13 15l7-2.6 14.6 25L28 42z" fill="#fff" /><path d="M83 15l-7-2.6-14.6 25L68 42z" fill="#fff" />
      <path d="M24 17.5c9-4 15-3 22 0l24 1.6 1.5 14.4-9 8c-4 4-8 6.8-12 7.2-4.6.5-9-2.4-13-6L25 32z" fill="#8A5234" />
      <path d="M46 17.5c-5 1.6-8.4 5-10 9.6-.8 2.6 3.6 4.4 6.6 2.4l6.4-4.4 15.6 13.2c3.4 3 7.4-.6 5.4-4l2-13.6-9.4-3.2z" fill="#B87650" /><path d="M58.5 38.5l-4.4 5.4M52.5 41.5l-3.6 4.6M64 35l-4.6 5" stroke="#5F3420" strokeWidth="1.4" strokeLinecap="round" />
    </Card>,
  ],
  // The payment is split, the photographer has a first part, and the rest stays locked and guarded.
  held: [
    <Card key="c" id="sk-h1" from="#2C4F9E" to="#0B1F4D">
      <g transform="translate(46 32)"><circle r="20" cy="2" fill="#B87304" /><circle r="20" fill="#FFC928" /><circle r="14.6" fill="none" stroke="#E79F0C" strokeWidth="1.8" /></g>
      <path d="M46 32V12A20 20 0 0 1 64.6 24.6z" fill="#13306d" />
      <g className="sk-slice"><path d="M46 32V12A20 20 0 0 1 64.6 24.6z" transform="translate(6 -4)" fill="#FF5CA8" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" /></g>
    </Card>,
    <Card key="p" id="sk-h2" from="#20B8C9" to="#0B6A86"><Camera x={42} y={31} s={1.12} /><Coin x={71} y={43} r={11} className="sk-drop" /></Card>,
    <Card key="v" id="sk-h3" from="#8C99AF" to="#414D63">
      <rect x="21" y="6" width="54" height="46" rx="5" fill="#2A3448" /><rect x="24.5" y="9.5" width="47" height="39" rx="3" fill="#C9D3E2" /><rect x="24.5" y="9.5" width="47" height="39" rx="3" fill="none" stroke="#8795AB" strokeWidth="1.6" />
      <path d="M27 52v3.4M69 52v3.4" stroke="#2A3448" strokeWidth="5" strokeLinecap="round" /><path d="M20.5 18v8M20.5 33v8" stroke="#E7ECF5" strokeWidth="3" strokeLinecap="round" />
      <g transform="translate(48 29)"><g className="sk-dial"><circle r="12.4" fill="#3A465D" /><circle r="9" fill="#E9EEF7" />{[0, 60, 120].map((a) => <path key={a} d="M0 -14.6V14.6" transform={`rotate(${a})`} stroke="#5B6880" strokeWidth="2.6" strokeLinecap="round" />)}<circle r="5.2" fill="#FFC928" stroke="#B87304" strokeWidth="1.4" /></g></g>
    </Card>,
    <Card key="g" id="sk-h4" from="#F20C8F" to="#083A85">
      <path d="M48 6.5c6.6 4.6 12.6 6.2 19 6.4v15.6C67 41 59.4 49.4 48 54 36.6 49.4 29 41 29 28.500V12.900c6.400-.2 12.400-1.800 19-6.400z" fill="#fff" /><path d="M48 11c5.200 3.300 10 4.800 15 5.200v12.300C63 38.700 57 45.600 48 49.600 39 45.600 33 38.700 33 28.500V16.200c5-.4 9.800-1.900 15-5.200z" fill="#EAF1FF" />
      <image href="/logo-192.png" x="36" y="17" width="24" height="24" preserveAspectRatio="xMidYMid meet" />
    </Card>,
  ],
  // The album itself follows three of its photos.
  delivered: [
    <img key="1" src="/landing/step-photo-1.webp" alt="" width={288} height={180} loading="lazy" decoding="async" />,
    <img key="2" src="/landing/step-photo-2.webp" alt="" width={288} height={180} loading="lazy" decoding="async" />,
    <img key="3" src="/landing/step-photo-3.webp" alt="" width={288} height={180} loading="lazy" decoding="async" />,
    <Card key="a" id="sk-d4" from="#3B7BEA" to="#083A85">
      <g transform="rotate(-9 40 32)"><rect x="24" y="12" width="36" height="36" rx="3" fill="#BCD3FA" /></g><g transform="rotate(7 52 32)"><rect x="32" y="12" width="36" height="36" rx="3" fill="#DCE8FD" /></g>
      <rect x="29" y="11" width="38" height="38" rx="3.500" fill="#fff" /><rect x="32" y="14" width="32" height="26" rx="1.500" fill="#8FC6F5" /><circle cx="56" cy="21" r="3.600" fill="#FFD34D" /><path d="M32 38l9.500-11.500 7 8 4.500-4.500 11 9.500v.5H32z" fill="#159A6B" />
      <path className="sk-heart" d="M70 53c-7-4.200-10.600-7.800-10.600-12 0-3.200 2.300-5.400 5.200-5.400 2.300 0 4.200 1.200 5.400 3.200 1.200-2 3.100-3.200 5.400-3.200 2.900 0 5.200 2.200 5.200 5.400 0 4.200-3.600 7.800-10.600 12z" fill="#F20C8F" stroke="#fff" strokeWidth="1.800" />
    </Card>,
  ],
  // The lock opens, the money moves, the phone rings, and the photographer is paid.
  released: [
    <Card key="l" id="sk-r1" from="#FFB52E" to="#D96B06">
      <path className="sk-shackle" d="M37 30V20.500a11 11 0 0 1 22 0V24" fill="none" stroke="#fff" strokeWidth="5.400" strokeLinecap="round" /><rect x="29" y="27" width="38" height="26" rx="5" fill="#14264f" /><path d="M29 32a5 5 0 0 1 5-5h28a5 5 0 0 1 5 5v2H29z" fill="#24407c" />
      <circle cx="48" cy="38.500" r="4" fill="#FFC928" /><path d="M48 40v6.500" stroke="#FFC928" strokeWidth="3.400" strokeLinecap="round" />
    </Card>,
    <Card key="m" id="sk-r2" from="#1FB573" to="#075E3D">
      <path d="M9 21h17M5 31h16M11 41h13" stroke="#fff" strokeOpacity=".65" strokeWidth="2.600" strokeLinecap="round" />
      <g className="sk-fly"><rect x="33" y="17" width="50" height="28" rx="3.500" fill="#0A7A4A" /><rect x="30" y="14" width="50" height="28" rx="3.500" fill="#D8F7E6" /><rect x="33.500" y="17.500" width="43" height="21" rx="2" fill="none" stroke="#2BA873" strokeWidth="1.400" /><circle cx="55" cy="28" r="7.400" fill="#2BA873" /><path d="M51.600 28.200l2.400 2.500 4.500-5.300" fill="none" stroke="#fff" strokeWidth="2.100" strokeLinecap="round" strokeLinejoin="round" /></g>
    </Card>,
    <Card key="t" id="sk-r3" from="#8A6BFF" to="#3B1D9E">
      <g transform="rotate(8 46 32)"><rect x="31" y="4" width="32" height="58" rx="6" fill="#0D1428" /><rect x="33.600" y="7" width="26.800" height="55" rx="3.600" fill="#EAF0FC" /><rect x="42" y="8.600" width="10" height="2.400" rx="1.200" fill="#0D1428" /><path d="M38 47h18M38 53h12" stroke="#C6D0E3" strokeWidth="2.800" strokeLinecap="round" /></g>
      <g className="sk-note"><rect x="20" y="17" width="58" height="20" rx="6" fill="#fff" /><rect x="20.500" y="17.500" width="57" height="19" rx="5.500" fill="none" stroke="#D7DEEC" /><Coin x={31} y={28.400} r={6.600} /><path d="M43 24.500h26M43 30.500h17" stroke="#9AA8C0" strokeWidth="2.800" strokeLinecap="round" /></g>
      <circle cx="78" cy="17" r="5.400" fill="#F20C8F" stroke="#fff" strokeWidth="1.600" />
    </Card>,
    <Card key="w" id="sk-r4" from="#2B65D9" to="#0A2358">
      <Coin x={40} y={18} r={9} className="sk-drop" /><Coin x={56} y={16} r={9} className="sk-drop sk-late" />
      <path d="M20 23a5 5 0 0 1 5-5h4v6h38v-4h2a5 5 0 0 1 5 5v24a5 5 0 0 1-5 5H25a5 5 0 0 1-5-5z" fill="#7A3E1D" /><rect x="20" y="24" width="54" height="30" rx="5" fill="#A6592C" /><path d="M24 28h46" stroke="#D08A58" strokeWidth="1.300" strokeDasharray="3 2.600" /><path d="M78 33H64a6 6 0 0 0 0 12h14z" fill="#7A3E1D" /><circle cx="65.500" cy="39" r="2.700" fill="#FFC928" /><Tick x={27} y={46} r={7.400} />
    </Card>,
  ],
};

export default function StepCards({ step }: { step: StepHand }) {
  return <ul className={`pm pm-hand sk sk-${step}`} aria-hidden="true">{HANDS[step].map((card, i) => <li key={i}>{card}</li>)}</ul>;
}
