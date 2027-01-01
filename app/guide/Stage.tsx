'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useTheme } from '@/lib/theme/theme';
import { aim, CLOSE, FAR, lineOf, middle, ring, through, travel, type Cam, type Point } from './camera';
import type { GuideWords } from './copy';
import { boxOf } from './spots';
import { picture, type Device } from './tours';

const px = ([x, y]: Point) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;
/** The pen's way to the button, and its way around it. */
const WAY = 820, ROUND = 760, AWAY = 320;

/**
 * A real screen of Connekyt in a computer or a phone. The camera goes to one button, a pen draws a circle around it, and pressing it, or
 * letting it play, brings the next screen. Everything that moves is a transform or a drawn line; nothing here ticks in React.
 */
export default function Stage({ run, c, l, device, scene, spot, closest, name, calm, pressed, onReady, onPress, onSwipe, end }: {
  /** Goes up when a step is told, also when it is the same one again. */ run: number; c: GuideWords; l: 'en' | 'fr' | 'es'; /** Not known before the page runs: until then the frame follows the width of the window. */ device: Device | null; scene: string; spot: string; closest?: number; name: string; calm: boolean;
  /** The circled button is being pressed right now. */ pressed: boolean; onReady: () => void; onPress: () => void; onSwipe: (by: 1 | -1) => void; end?: ReactNode;
}) {
  const theme = useTheme(), screen = useRef<HTMLDivElement>(null), pen = useRef<HTMLDivElement>(null), line = useRef<SVGGElement>(null), wave = useRef<HTMLElement>(null);
  const [size, setSize] = useState<Point | null>(null), [layers, setLayers] = useState<string[]>([]), [cam, setCam] = useState<Cam>(FAR), [lost, setLost] = useState(false), [tries, setTries] = useState(0), [drawn, setDrawn] = useState(false);
  const at = useRef<Point | null>(null), was = useRef(''), done = useRef(''), from = useRef(0), ready = useRef(onReady); ready.current = onReady;
  const src = device ? picture(scene, device, l, theme) : null, box = device ? boxOf(scene, device, l, spot) : null, shut = Boolean(end);
  const near: typeof CLOSE.d = closest ? [CLOSE[device ?? 'd'][0], device === 'p' ? 1.1 : closest, 0.5] : CLOSE[device ?? 'd'];

  useBeforePaint(() => {
    const el = screen.current; if (!el) return;
    const read = () => setSize((s) => { const n: Point = [el.clientWidth, el.clientHeight]; return s && s[0] === n[0] && s[1] === n[1] ? s : n; });
    read(); if (typeof ResizeObserver === 'undefined') return;
    const o = new ResizeObserver(read); o.observe(el); return () => o.disconnect();
  }, []);

  const put = useCallback((p: Point) => { at.current = p; if (pen.current) { pen.current.getAnimations?.().forEach((a) => a.cancel()); pen.current.style.transform = px(p); } }, []);

  useEffect(() => {
    if (!src || !box || !device || !size || !size[0]) return;
    let gone = false; const later: number[] = [], wait = (f: () => void, ms: number) => later.push(window.setTimeout(() => { if (!gone) f(); }, ms));
    const [W, H] = size, path = line.current, hand = pen.current, goal = aim(box, near), b = through(box, goal), round = ring(b, W, H, device === 'p' ? 8 : 11);
    const room = device === 'p' ? 34 : 44, rest: Point = [Math.min(W - room, Math.max(...round.map((p) => p[0])) + 5), Math.min(H - room, Math.max(...round.map((p) => p[1])) + 3)];
    // The window changed its size, nothing else: everything is put in its new place without being told again.
    const told = `${src} ${spot} ${run}`, still = calm || done.current === told;
    setDrawn(false); if (path) { path.getAnimations?.().forEach((a) => a.cancel()); path.style.opacity = '0'; }

    const draw = () => {
      if (!path || !hand) return;
      const d = lineOf(round); [...path.children].forEach((x) => x.setAttribute('d', d)); path.style.opacity = '1';
      if (still || !hand.animate) { done.current = told; put(rest); setDrawn(true); ready.current(); return; }
      const go = travel(at.current ?? [W * 1.02, H * 0.84], round[0]), off = travel(round[round.length - 1], rest, 8), all = WAY + ROUND + AWAY;
      // The line grows by the length the pen has gone, so its tip is always where the ink is.
      let long = 0; const gone_ = round.map((p, i) => { if (i) long += Math.hypot(p[0] - round[i - 1][0], p[1] - round[i - 1][1]); return long; });
      const t1 = WAY / all, t2 = (WAY + ROUND) / all, slow = (q: number) => q * q * (3 - 2 * q), turn = round.map((_, i) => t1 + (t2 - t1) * (i / (round.length - 1)));
      const along = round.map((_, i) => { const d = slow(i / (round.length - 1)) * long, k = Math.max(1, gone_.findIndex((g) => g >= d - 1e-6)), a = gone_[k - 1], s = gone_[k] - a || 1, q = (d - a) / s; return { d: d / long, p: [round[k - 1][0] + (round[k][0] - round[k - 1][0]) * q, round[k - 1][1] + (round[k][1] - round[k - 1][1]) * q] as Point }; });
      path.animate([{ strokeDashoffset: 1, opacity: 0, offset: 0 }, { strokeDashoffset: 1, opacity: 0, offset: t1 }, ...along.map((x, i) => ({ strokeDashoffset: 1 - x.d, opacity: 1, offset: Math.min(turn[i] + (i ? 0 : 1e-4), t2) })), { strokeDashoffset: 0, opacity: 1, offset: 1 }], { duration: all, fill: 'both' });
      hand.animate([...go.map((p, i) => ({ transform: px(p), offset: t1 * (i / (go.length - 1)) })), ...along.slice(1).map((x, i) => ({ transform: px(x.p), offset: turn[i + 1] })), ...off.slice(1).map((p, i) => ({ transform: px(p), offset: t2 + (1 - t2) * ((i + 1) / (off.length - 1)) }))], { duration: all, fill: 'both' });
      at.current = rest;
      wait(() => { done.current = told; put(rest); setDrawn(true); ready.current(); }, all);
    };
    const show = () => {
      if (gone) return;
      const key = `${scene}-${device}`, same = was.current === key, first = !was.current; was.current = key;
      setLost(false); setLayers((p) => (p[p.length - 1] === src ? p : [...p.slice(-1), src]));
      if (still) { setCam(goal); draw(); return; }
      if (!same) setCam(FAR);
      wait(() => setCam(goal), same ? 0 : first ? 900 : 640); wait(draw, same ? 260 : first ? 1300 : 1080);
    };
    const img = new Image(); img.src = src;
    (img.decode ? img.decode() : new Promise<void>((ok, no) => { img.onload = () => ok(); img.onerror = no; })).then(show, () => { if (!gone) (img.naturalWidth ? show() : setLost(true)); });
    return () => { gone = true; later.forEach((x) => window.clearTimeout(x)); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- box follows from scene, spot, device and language
  }, [src, spot, run, device, size, calm, tries, put]);

  // The pen goes to the middle of the button, dips, and a ring runs out from there.
  useEffect(() => {
    if (!pressed || !box || !device || !size || calm) return;
    const b = through(box, aim(box, near)), m = middle(b, size[0], size[1]), hand = pen.current, w = wave.current, a = at.current ?? m;
    hand?.animate?.([{ transform: px(a) }, { transform: px(m), offset: 0.55 }, { transform: `${px(m)} scale(.86)`, offset: 0.72 }, { transform: px(m) }], { duration: 430, easing: 'cubic-bezier(.3, .7, .3, 1)', fill: 'forwards' });
    if (w) { w.style.left = `${m[0]}px`; w.style.top = `${m[1]}px`; w.animate?.([{ opacity: 0, transform: 'scale(.1)' }, { opacity: 0.55, transform: 'scale(.35)', offset: 0.1 }, { opacity: 0, transform: 'scale(1)' }], { duration: 620, delay: 270, easing: 'cubic-bezier(.1, .6, .3, 1)' }); }
    at.current = m;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each press
  }, [pressed]);

  const spotAt = box && device ? through(box, aim(box, near)) : null;
  /** Somebody pressed beside the button: the circle says where it is. */
  const hint = () => { if (drawn && !calm) line.current?.lastElementChild?.animate?.([{}, { strokeWidth: '9', offset: 0.35 }, {}], { duration: 460 }); };
  const part = (n: number) => `${(n * 100).toFixed(2)}%`;

  return (
    <div className="gd-dev" data-device={device ?? undefined} data-near={cam.z > 1 || undefined}>
      <div className="gd-case">
        <div className="gd-screen" ref={screen} onClick={hint} onPointerDown={(e) => { from.current = e.clientX; }}
          onPointerUp={(e) => { const by = e.clientX - from.current; if (e.pointerType !== 'mouse' && Math.abs(by) > 46) onSwipe(by < 0 ? 1 : -1); }}>
          <div className="gd-world" style={{ transform: `translate(${part(cam.x)}, ${part(cam.y)}) scale(${cam.z})` }}>
            {layers.map((s, i) => <img key={s} src={s} alt={i === layers.length - 1 ? c.screen(name) : ''} draggable={false} />)}
          </div>
          {size && <svg className="gd-line" width={size[0]} height={size[1]} aria-hidden="true"><g ref={line}><path pathLength={1} /><path pathLength={1} /></g></svg>}
          <i className="gd-wave" ref={wave} aria-hidden="true" />
          {spotAt && drawn && !shut && <button type="button" className="gd-spot ck-keep-radius" aria-label={c.press} onClick={(e) => { e.stopPropagation(); onPress(); }} style={{ left: part(spotAt[0]), top: part(spotAt[1]), width: part(spotAt[2]), height: part(spotAt[3]) }} />}
          <div className="gd-pen" ref={pen} data-off={shut || !layers.length || undefined} aria-hidden="true">
            <svg viewBox="0 0 64 64"><path d="M15 15 53 53" stroke="#fff" strokeWidth="21" strokeLinecap="round" /><path d="M15 15 53 53" stroke="#F20C8F" strokeWidth="16" strokeLinecap="round" /><path d="M44 44l9 9" stroke="#083A85" strokeWidth="16" strokeLinecap="round" /><path d="M18 13 49 44" stroke="#fff" strokeOpacity=".4" strokeWidth="3" strokeLinecap="round" /><path d="M1.6 1.6 19.5 8 8 19.5Z" fill="#14181f" stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" /></svg>
          </div>
          {lost && <div className="gd-lost" role="alert"><p>{c.lost}</p><button type="button" className="ln-btn ln-btn-pink" onClick={() => { setLost(false); setTries((n) => n + 1); }}>{c.retry}</button></div>}
          {end}
        </div>
      </div>
      <i className="gd-foot" aria-hidden="true" />
      {/* The light of the screen on the wall behind it. */}
      {layers.length > 0 && <span className="gd-glow" aria-hidden="true"><img key={layers[layers.length - 1]} src={layers[layers.length - 1]} alt="" /></span>}
    </div>
  );
}
