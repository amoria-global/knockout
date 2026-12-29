'use client';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { inPen } from '../user/photographers/roster';
import { useWords, type Kind } from './words';
import './stage.css';

/**
 * Something that hangs on the wire. It swings like a real thing: a little when it arrives, when somebody passes over it, when an answer is
 * given, and as far as it is pulled. The only thing that moves is one angle, and nothing runs while it hangs still.
 */
export function Hang({ children, nudge, className, at = 0, reach = 260 }: { children: ReactNode; /** Give it a new number to give it a push. */ nudge?: unknown; className?: string; at?: number; /** How long its cord is, for the weight of the swing. */ reach?: number }) {
  const el = useRef<HTMLDivElement>(null), push = useRef<(v: number) => void>(() => {}), first = useRef(true);
  useEffect(() => {
    const n = el.current, wall = n?.closest<HTMLElement>('.st');
    if (!n || !wall || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let a = at, v = 0, raf = 0, last = 0, held: { x: number; from: number } | null = null, px = NaN;
    const pull = 2600 / reach;
    const show = () => n.style.setProperty('--a', `${a.toFixed(2)}deg`);
    const tick = (t: number) => {
      const d = Math.min(32, t - last || 16) / 1000; last = t;
      if (!held) { v += (-pull * 4 * (a - at) - 1.5 * v) * d; a += v * d; }
      show();
      if (held || Math.abs(v) > .25 || Math.abs(a - at) > .06) raf = requestAnimationFrame(tick); else { a = at; show(); raf = 0; }
    };
    const go = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    push.current = (x) => { v += x; go(); };
    const over = (e: PointerEvent) => {
      if (held) { a = Math.max(-38, Math.min(38, held.from - (e.clientX - held.x) / reach * 57)); return; }
      const r = n.getBoundingClientRect(), was = px; px = e.clientX;
      if (Number.isNaN(was) || e.clientX < r.left - 30 || e.clientX > r.right + 30 || e.clientY < r.top || e.clientY > r.bottom + 30) return;
      push.current(Math.max(-9, Math.min(9, -(px - was) * .5)));
    };
    const down = (e: PointerEvent) => { if (e.pointerType !== 'mouse' || (e.target as Element).closest('button')) return; e.preventDefault(); held = { x: e.clientX, from: a }; v = 0; n.setPointerCapture(e.pointerId); go(); };
    const up = () => { held = null; go(); };
    wall.addEventListener('pointermove', over, { passive: true }); n.addEventListener('pointerdown', down); n.addEventListener('pointerup', up); n.addEventListener('pointercancel', up);
    push.current(at > 0 ? -46 : 46);
    return () => { cancelAnimationFrame(raf); wall.removeEventListener('pointermove', over); n.removeEventListener('pointerdown', down); n.removeEventListener('pointerup', up); n.removeEventListener('pointercancel', up); };
  }, [at, reach]);
  useEffect(() => { if (first.current) { first.current = false; return; } push.current(38); }, [nudge]);
  return <div ref={el} className={`st-hang ${className ?? ''}`} style={{ '--a': `${at}deg` } as CSSProperties}>{children}</div>;
}

const Peg = () => <i className="st-peg" />;
/** The lines of a barcode: always the same ones for the same name. */
const bars = (of: string) => { let h = 7; const out: string[] = []; for (let i = 0, x = 0; x < 100; i++) { h = (h * 31 + (of.charCodeAt(i % Math.max(1, of.length)) || 9)) % 997; const w = 1 + h % 4, g = 1 + (h >> 3) % 3; out.push(`M${x} 0h${w}v20h-${w}z`); x += w + g; } return out.join(''); };

export type Making = {
  kind: Kind;
  /** How many answers are given: 0 to 4, and the fourth is the code. */
  done?: number;
  /** The name as it is being typed. */
  name?: string;
  /** How sharp the picture that is being made is: 0 to 1. */
  sharp?: number;
};
const blur = (sharp: number) => ({ '--blur': `${((1 - sharp) * 16).toFixed(1)}px` } as CSSProperties);

/** What somebody gets for joining. It is made in front of them, one piece for each answer. */
export function Thing({ kind, done = 0, name = '', sharp = 0 }: Making) {
  const w = useWords().on, who = inPen(name.trim()), size = { '--len': Math.max(9, who.length) } as CSSProperties;
  if (kind === 'Client') return (
    <div className="ob ob-strip">
      {[1, 2, 3, 4].map((n) => <span key={n} data-on={done >= n || undefined} data-next={(n === 3 && done === 2 && sharp > 0) || undefined} style={{ backgroundImage: `url(/sign/booth-${n}.webp)`, ...(n === 3 && done === 2 ? blur(sharp) : {}) }}><i /></span>)}
      <b data-name={!!who || undefined} style={size}>{who || w.booth}</b>
    </div>
  );
  if (kind === 'Coordinator') return (
    <div className="ob ob-pass">
      <u aria-hidden="true"><i /></u>
      <div><small>{w.crew}</small><span className="ob-face" data-on={done >= 1 || undefined}><i /></span>
        <b data-name={!!who || undefined}>{who || w.you}</b><em>{w.role}</em>
        <svg viewBox="0 0 100 20" preserveAspectRatio="none" data-on={done >= 2 || undefined}><path d={bars(who || 'connekyt')} /></svg>
        <strong data-on={done >= 4 || undefined}>{w.all}</strong><span className="ob-shine" data-on={done >= 3 || undefined} style={{ opacity: done === 2 ? sharp * .8 : undefined }} /></div>
    </div>
  );
  if (kind === 'Viewer') return (
    <div className="ob ob-ticket">
      <div><span className="ob-face" data-on={done >= 1 || undefined}><i /></span><small>{w.live}</small><b data-name={!!who || undefined}>{who || w.you}</b><em>{w.seat}</em></div>
      <p data-on={done >= 4 || undefined}><small>{w.admit}</small><svg viewBox="0 0 100 20" preserveAspectRatio="none" data-on={done >= 2 || undefined}><path d={bars(who || 'connekyt')} /></svg></p>
    </div>
  );
  const pic = kind === 'Photographer' ? 'photographer' : kind === 'face' ? 'login' : 'wire-1';
  return (
    <div className="ob ob-print" data-kind={kind} data-turned={(kind === 'key' && done < 4) || undefined}>
      <div><span className="ob-face" data-step={kind === 'Photographer' ? done : 4} style={{ backgroundImage: `url(/sign/${pic}.webp)`, ...(kind === 'face' ? blur(sharp) : kind === 'Photographer' && done === 2 ? blur(.45 + sharp * .55) : {}) }}><i /></span><b data-name={!!who || undefined} style={size}>{who}</b></div>
      {kind === 'key' && <div className="ob-behind" aria-hidden="true"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54" /><circle cx="60" cy="60" r="38" /><path id="ob-round" d="M60 60m-43 0a43 43 0 1 1 86 0a43 43 0 1 1-86 0" /><text><textPath href="#ob-round">CONNEKYT · KIGALI · CONNEKYT · KIGALI ·</textPath></text><text x="60" y="65" textAnchor="middle">{new Date().getFullYear()}</text></svg></div>}
    </div>
  );
}

/** The wall beside the questions: a wire, the thing on it, and a line by hand that changes with every answer. */
export default function Stage(p: Making & { say: string; /** A push without an answer: what was typed is not right. */ shake?: number }) {
  const { kind, done = 0, say, shake = 0 } = p, push = done * 100 + shake;
  return (
    <aside className="st" data-kind={kind} aria-hidden="true">
      <i className="st-light" /><i className="st-wire" />
      {kind === 'login' ? (
        <div className="st-row">
          <Hang at={-2.5} reach={230} nudge={push}><Peg /><div className="ob ob-print"><div><span className="ob-face" data-step={4} style={{ backgroundImage: 'url(/sign/wire-2.webp)' }} /></div></div></Hang>
          <Hang at={1.2} reach={300} nudge={push} className="st-main"><Peg /><div className="ob ob-print"><div><span className="ob-face" data-step={4} style={{ backgroundImage: 'url(/sign/login.webp)' }} /></div></div></Hang>
          <Hang at={3} reach={250} nudge={push}><Peg /><div className="ob ob-print"><div><span className="ob-face" data-step={4} style={{ backgroundImage: 'url(/sign/wire-1.webp)' }} /></div></div></Hang>
        </div>
      ) : <Hang key={kind} at={kind === 'Viewer' ? -3 : -1.4} nudge={push} reach={kind === 'Coordinator' ? 420 : 300} className="st-one">{kind !== 'Coordinator' && <Peg />}{kind === 'Viewer' && <Peg />}<Thing {...p} /></Hang>}
      {done > 0 && kind !== 'key' && <i key={done} className="st-flash" />}
      <p key={say}>{say}</p>
    </aside>
  );
}
