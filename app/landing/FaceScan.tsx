'use client';
import { useEffect, useRef, useState } from 'react';
import { useCopy } from './copy';
import type { FaceScene } from './faceScene';
import { useCalm } from './hooks';
import Title from './Title';

/**
 * The face search, shown instead of explained: a head of light is read by a scan line, and the photos of that guest come out of the ones
 * going round it. Sample photos and a sculpted head; nothing is searched here. The whole card leads to the real search.
 */
export default function FaceScan({ paused }: { paused: boolean }) {
  const c = useCopy().face;
  const calm = useCalm();
  const card = useRef<HTMLAnchorElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [alive, setAlive] = useState(false);
  const [found, setFound] = useState(true);
  const stop = useRef(false);
  /** Without 3D graphics the head is drawn as plain lines, on a new canvas, because one that has begun in 3D stays so. */
  const [plain, setPlain] = useState(false);
  useEffect(() => { stop.current = paused; card.current?.dispatchEvent(new Event('face-wake')); }, [paused]);

  useEffect(() => {
    const el = card.current, cv = canvas.current;
    if (!el || !cv || calm) return;
    let scene: FaceScene | null = null, dead = false, raf = 0, back = 0, seen = false, clock = 0, last = 0, said = true, wait = 0, tx = 0, ty = 0;
    const phone = window.matchMedia('(max-width: 767px)').matches;
    const fit = () => scene?.size({ width: cv.clientWidth || 1, height: cv.clientHeight || 1, dpr: Math.min(window.devicePixelRatio || 1, 2) });
    const go = () => { if (!raf && !dead && scene && seen && !document.hidden && !stop.current) raf = requestAnimationFrame(tick); };
    let round = 8.4, at = 3.9, gone = 7.5;
    const tick = (now: number) => {
      raf = 0;
      if (!scene) return;
      if ((phone || plain) && now - last < 30) { go(); return; }
      clock += Math.min(60, now - (last || now)) / 1000; last = now;
      const t = Math.min(1, clock / 1.7), gather = 1 - (1 - t) ** 3, run = Math.max(0, clock - 1.1), into = run % round;
      if (!scene.draw({ time: clock, into, gather, x: tx, y: ty })) { failed(); return; }
      const now_ = into > at && into < gone;
      if (now_ !== said) { said = now_; setFound(now_); }
      go();
    };
    const failed = () => { scene = null; setAlive(false); setFound(true); };
    const begin = async () => {
      try {
        const [make, sheet] = await Promise.all([import('./faceScene'), new Promise<HTMLImageElement>((ok, no) => { const i = new window.Image(); i.onload = () => ok(i); i.onerror = no; i.src = '/landing/face-sheet.webp'; })]);
        if (dead) return;
        const made = plain ? await (await import('./faceFlat')).createFlatFace(cv, sheet) : await make.createFaceScene(cv, sheet);
        if (dead) { made?.end(); return; }
        scene = made;
        if (!scene) { if (!plain) setPlain(true); return; }
        round = make.ROUND; at = make.FOUND; gone = make.GONE;
        fit();
        setAlive(true);
        go();
      } catch { /* the still picture stays */ }
    };
    // The page comes first: the head is built when a pointer moves, or once everything else has settled, and never in the middle of a scroll.
    let scrolled = -1e9;
    const rolls = () => { scrolled = performance.now(); };
    window.addEventListener('scroll', rolls, { passive: true });
    // The chip is given a moment to come back. When it does not, the head goes on without it.
    const lost = (e: Event) => { e.preventDefault(); failed(); back = window.setTimeout(() => setPlain(true), 2500); };
    const again = () => { window.clearTimeout(back); void begin(); };
    let begun = false;
    if (plain) { begun = true; void begin(); }
    const start = () => {
      if (begun || dead) return;
      window.clearTimeout(wait);
      if (performance.now() - scrolled < 500 || !seen) { wait = window.setTimeout(start, 600); return; }
      begun = true;
      void begin();
    };
    const later = () => { wait = window.setTimeout(start, 3400); };
    const first = ['pointermove', 'pointerdown'] as const;
    first.forEach((n) => window.addEventListener(n, start, { once: true, passive: true }));
    if (document.readyState === 'complete') later(); else window.addEventListener('load', later, { once: true });
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = 0; go(); });
    const ro = new ResizeObserver(fit);
    const wake = () => { last = 0; go(); };
    // The head turns a little towards the pointer, wherever it is in the hero.
    const area = el.closest('.ln-hero') as HTMLElement | null;
    const look = (e: PointerEvent) => {
      const b = cv.getBoundingClientRect(), k = (v: number) => Math.max(-1, Math.min(1, v));
      tx = k((e.clientX - b.left - b.width / 2) / (window.innerWidth * 0.4)); ty = k((e.clientY - b.top - b.height / 2) / (window.innerHeight * 0.5));
      el.style.setProperty('--rx', `${(-ty * 5).toFixed(2)}deg`); el.style.setProperty('--ry', `${(tx * 6).toFixed(2)}deg`);
    };
    const away = () => { tx = ty = 0; el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); };
    io.observe(el); ro.observe(cv);
    el.addEventListener('face-wake', wake);
    document.addEventListener('visibilitychange', wake);
    cv.addEventListener('webglcontextlost', lost);
    cv.addEventListener('webglcontextrestored', again);
    area?.addEventListener('pointermove', look, { passive: true });
    area?.addEventListener('pointerleave', away);
    return () => {
      dead = true;
      cancelAnimationFrame(raf); window.clearTimeout(wait); window.clearTimeout(back);
      first.forEach((n) => window.removeEventListener(n, start));
      window.removeEventListener('load', later);
      io.disconnect(); ro.disconnect();
      el.removeEventListener('face-wake', wake);
      document.removeEventListener('visibilitychange', wake);
      cv.removeEventListener('webglcontextlost', lost);
      cv.removeEventListener('webglcontextrestored', again);
      window.removeEventListener('scroll', rolls);
      area?.removeEventListener('pointermove', look);
      area?.removeEventListener('pointerleave', away);
      scene?.end();
    };
  }, [calm, plain]);

  return (
    <a ref={card} className="fs" href="/user/find-my-photos" data-alive={(alive && !calm) || undefined} data-found={found || undefined} data-paused={paused || undefined}>
      <span className="fs-edge" aria-hidden="true" />
      <span className="fs-say">
        <Title as="p" className="fs-title" text={c.title} />
        <span className="fs-line">{c.line}</span>
        <span className="fs-state" aria-hidden="true"><i /><b key={String(found)}>{found ? c.found : c.reading}</b></span>
      </span>
      <span className="fs-stage" aria-hidden="true">
        <img src="/landing/face-still.webp" alt="" width={448} height={464} decoding="async" fetchPriority="low" />
        <canvas key={plain ? 'plain' : 'chip'} ref={canvas} />
      </span>
    </a>
  );
}
