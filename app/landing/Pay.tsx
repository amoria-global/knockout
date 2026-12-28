'use client';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent } from 'react';
import { useCopy } from './copy';
import PayCards, { PAY_WAYS, PayCard } from '../components/PayCards';
import StepCards, { type StepHand } from './StepCards';
import Title from './Title';
import { useCalm, useSeen } from './hooks';

const never = () => () => {};

const BLADES = 9, R = 214, STEP = 72;
/** How far the aperture stands open at each step, 0 to 1. */
const OPEN = [0.6, 0.46, 0, 0.97, 0.97];
/** The hand of cards beside each step; the second one is the ways to pay. */
const HAND: (StepHand | 'pay')[] = ['agree', 'pay', 'held', 'delivered', 'released'];

/** One blade of an iris: along one side of the opening, out to the barrel, and back. */
function blade(i: number, open: number): string {
  const r = 2 + open * (R - 6), turn = open * 0.9, a = (i / BLADES) * Math.PI * 2 + turn, step = (Math.PI * 2) / BLADES;
  const p = (ang: number): [number, number] => [Math.cos(ang) * r, Math.sin(ang) * r];
  const out = ([x1, y1]: [number, number], [x2, y2]: [number, number]): [number, number] => {
    const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, b = x1 * ux + y1 * uy;
    const t = -b + Math.sqrt(Math.max(0, b * b - (x1 * x1 + y1 * y1) + R * R));
    return [x1 + ux * t, y1 + uy * t];
  };
  const v0 = p(a), v1 = p(a + step), v2 = p(a + 2 * step), o1 = out(v0, v1), o2 = out(v1, v2);
  const f = (q: [number, number]) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
  return `M${f(v1)}L${f(o1)}A${R} ${R} 0 0 1 ${f(o2)}Z`;
}

/**
 * How a booking payment moves, as a lens to turn. The wording follows the backend (BookingService, MilestonePaymentService): one part
 * goes to the photographer after accepting, one part is held until the album is delivered, and the rest until the photobook step.
 */
export default function Pay() {
  const c = useCopy();
  const calm = useCalm();
  const [turns, setTurns] = useState(0);
  const step = ((turns % 5) + 5) % 5;
  // The first hand is dealt when somebody is there to see it. Without JavaScript it simply lies on the table.
  const list = useRef<HTMLOListElement>(null);
  const seen = useSeen(list, { threshold: 0.4, once: true });
  const here = useSyncExternalStore(never, () => true, () => false);
  // Whoever follows "See payment options" finds the ways to pay on the table.
  useEffect(() => {
    const come = () => { if (window.location.hash === '#pay') setTurns(1); };
    come();
    window.addEventListener('hashchange', come);
    return () => window.removeEventListener('hashchange', come);
  }, []);
  const blades = useRef<(SVGPathElement | null)[]>([]);
  const ring = useRef<SVGGElement>(null);
  const now = useRef({ open: OPEN[0], ang: 0 });
  const drag = useRef<{ x: number; ang: number; moved: boolean } | null>(null);
  const raf = useRef(0);

  const draw = useCallback(() => {
    blades.current.forEach((b, i) => b?.setAttribute('d', blade(i, now.current.open)));
    ring.current?.setAttribute('transform', `rotate(${now.current.ang.toFixed(2)})`);
  }, []);
  const settle = useCallback((open: number, ang: number) => {
    cancelAnimationFrame(raf.current);
    if (calm) { now.current = { open, ang }; draw(); return; }
    let last = performance.now();
    const go = (t: number) => {
      const k = 1 - Math.exp(-Math.min(50, t - last) / 130); last = t;
      const n = now.current;
      n.open += (open - n.open) * k; n.ang += (ang - n.ang) * k;
      const done = Math.abs(open - n.open) < 0.002 && Math.abs(ang - n.ang) < 0.05;
      if (done) { n.open = open; n.ang = ang; }
      draw();
      if (!done) raf.current = requestAnimationFrame(go);
    };
    raf.current = requestAnimationFrame(go);
  }, [calm, draw]);
  useEffect(() => { settle(OPEN[step], -turns * STEP); }, [step, turns, settle]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const down = (e: PointerEvent) => { cancelAnimationFrame(raf.current); drag.current = { x: e.clientX, ang: now.current.ang, moved: false }; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 4) d.moved = true;
    const at = -(d.ang + dx * 0.32) / STEP, lo = Math.floor(at), f = at - lo, m = (n: number) => OPEN[((n % 5) + 5) % 5];
    now.current = { ang: d.ang + dx * 0.32, open: m(lo) + (m(lo + 1) - m(lo)) * f };
    draw();
  };
  const up = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const to = d.moved ? Math.round(-now.current.ang / STEP) : turns + 1;
    setTurns(to);
    settle(OPEN[((to % 5) + 5) % 5], -to * STEP);
  };
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    setTurns((n) => n + by);
  };
  const go = (i: number) => setTurns((n) => n + ((i - step + 7) % 5) - 2);

  return (
    <section id="pay" className="ln-pay" aria-labelledby="ln-pay-title">
      <div className="ln-in ln-pay-in">
        <div
          className="ln-lens"
          role="slider"
          tabIndex={0}
          aria-label={c.pay.ring}
          aria-valuemin={1}
          aria-valuemax={5}
          aria-valuenow={step + 1}
          aria-valuetext={c.pay.steps[step].name}
          onKeyDown={keys}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={() => { drag.current = null; settle(OPEN[step], -turns * STEP); }}
        >
          <svg viewBox="-300 -300 600 600" aria-hidden="true">
            <defs>
              <clipPath id="ln-iris"><circle r={R} /></clipPath>
              <linearGradient id="ln-metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" /><stop offset=".5" stopColor="#e6ebf2" /><stop offset="1" stopColor="#c9d2df" /></linearGradient>
              <linearGradient id="ln-blade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3a4252" /><stop offset="1" stopColor="#171b23" /></linearGradient>
              <radialGradient id="ln-glass"><stop offset=".7" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#052047" stopOpacity=".35" /></radialGradient>
            </defs>
            <circle r="296" fill="url(#ln-metal)" />
            <circle r="295" fill="none" stroke="#aeb9c9" strokeWidth="1.5" />
            <circle r="228" fill="#14181f" />
            <g clipPath="url(#ln-iris)">
              <rect x="-220" y="-220" width="440" height="440" fill="#f7f9fc" />
              <image href="/landing/pay-photo.webp" x="-216" y="-216" width="432" height="432" className="ln-pay-photo" data-on={step >= 3 || undefined} />
              <text className="ln-hand" y="22" data-on={step === 0 || undefined}>{c.pay.steps[0].name}</text>
              <g className="ln-ways" data-on={step === 1 || undefined}>{PAY_WAYS.map((way, i) => <PayCard key={way} way={way} x={i % 2 ? 4 : -90} y={i < 2 ? -58 : 4} width={86} height={54} />)}</g>
              {Array.from({ length: BLADES }, (_, i) => <path key={i} ref={(el) => { blades.current[i] = el; }} d={blade(i, OPEN[0])} fill="url(#ln-blade)" stroke="#6c7687" strokeWidth="1.2" />)}
              <text className="ln-hand ln-hand-w" y="22" data-on={step === 2 || undefined}>{c.pay.steps[2].name}</text>
              <circle r={R} fill="url(#ln-glass)" />
            </g>
            <g ref={ring} className="ln-barrel">
              {Array.from({ length: 60 }, (_, i) => <path key={i} d={`M0 ${i % 12 ? -291 : -288}V-296`} transform={`rotate(${i * 6})`} stroke="#14181f" strokeOpacity={i % 12 ? 0.3 : 0.8} strokeWidth="1.6" />)}
              {c.pay.steps.map((s, i) => (
                <text key={s.name} data-on={i === step || undefined} transform={`rotate(${i * STEP})`} y="-250" textAnchor="middle">{s.name}</text>
              ))}
            </g>
            <path d="M-11 -299H11L0 -282Z" fill="#F20C8F" />
          </svg>
        </div>
        <div className="ln-pay-say">
          <Title id="ln-pay-title" text={c.pay.title} />
          <ol ref={list} className="ln-steps" data-wait={(here && !seen && !calm) || undefined}>
            {c.pay.steps.map((s, i) => (
              <li key={s.name} data-on={i === step || undefined}>
                <button type="button" aria-current={i === step ? 'step' : undefined} onClick={() => go(i)}>{s.name}</button>
                {/* The payment cards say their names to a screen reader; the other hands only picture the words above them. */}
                <div className="ln-step-say">{s.text}{HAND[i] === 'pay' ? <PayCards look="hand" /> : <StepCards step={HAND[i]} />}</div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
