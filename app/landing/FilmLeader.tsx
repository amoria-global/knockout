'use client';
import { useEffect, useRef, useState } from 'react';
import { useCopy } from './copy';
import { PauseIcon } from './Hero';
import { useCalm } from './hooks';

/**
 * What an old projector does to a film: the holes run past, the light flutters, and scratches, hairs and dust jump from frame to frame.
 * The flutter is soft and never comes more than twice a second, because hard flashes can hurt people.
 */
export function FilmGate({ paused }: { paused: boolean }) {
  const calm = useCalm();
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = canvas.current, box = cv?.parentElement;
    if (!cv || !box || calm || paused) return;
    // Drawn by the processor on purpose: this many tiny shapes crashed the driver of an Intel HD 520, and every 3D drawing on the page with it.
    const g = cv.getContext('2d', { willReadFrequently: true });
    if (!g) return;
    let raf = 0, last = 0, seen = false, W = 0, H = 0, dark = 0, nextDark = 900, leak = 0;
    const R = Math.random, many = (n: number, f: () => void) => { for (let i = 0; i < n; i++) f(); };
    // Scratches stay for a few frames and drift, as they do when the film rubs on the same grain of sand.
    let lines: { x: number; life: number; w: number; a: number; dark: boolean }[] = [];
    const size = () => { W = box.clientWidth; H = box.clientHeight; cv.width = W; cv.height = H; };
    const spike = (x: number, y: number, r: number) => {
      const n = 5 + Math.floor(R() * 5);
      g.beginPath();
      for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * 6.283 + R() * 0.4, d = i % 2 ? r * (0.2 + R() * 0.25) : r * (0.6 + R() * 0.9); g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
      g.closePath(); g.fill();
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 83) return; // twelve pictures a second, the pace of an old film
      last = now;
      g.clearRect(0, 0, W, H);
      const wide = W / 700;
      if (R() < 0.42) lines.push({ x: R() * W, life: 2 + R() * 14, w: R() < 0.72 ? 1 : 2, a: 0.24 + R() * 0.42, dark: R() < 0.3 });
      lines = lines.filter((l) => l.life-- > 0).slice(-9);
      for (const l of lines) {
        l.x += (R() - 0.5) * 3;
        g.fillStyle = l.dark ? `rgba(20,0,12,${l.a})` : `rgba(255,240,220,${l.a * (0.5 + R() * 0.5)})`;
        const top = R() < 0.4 ? R() * H * 0.5 : 0;
        g.fillRect(l.x, top, l.w, H * (0.4 + R() * 0.6));
      }
      g.fillStyle = 'rgba(255,244,225,.75)';
      many(Math.round((6 + R() * 8) * wide), () => spike(R() * W, R() * H, 1.2 + R() * R() * 7));
      g.fillStyle = 'rgba(16,0,14,.7)';
      many(Math.round((4 + R() * 6) * wide), () => spike(R() * W, R() * H, 1.2 + R() * R() * 10));
      if (R() < 0.22) { // a hair caught in the gate
        const x = R() * W, y = R() * H, d = 14 + R() * 34;
        g.strokeStyle = 'rgba(16,0,14,.6)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + d * R(), y - d * R(), x + d, y + d * (R() - 0.5), x + d * (0.6 + R()), y + d * (R() - 0.3)); g.stroke();
      }
      // The lamp: a light leak that comes and goes, and now and then a moment of dark.
      leak += (R() - 0.5) * 0.12; leak = Math.max(0, Math.min(0.22, leak));
      if (leak > 0.02) { const x = W * (0.5 + 0.5 * Math.sin(now / 2300)), l = g.createRadialGradient(x, H * 0.5, 0, x, H * 0.5, H * 1.5); l.addColorStop(0, `rgba(255,190,110,${leak})`); l.addColorStop(1, 'rgba(255,120,80,0)'); g.fillStyle = l; g.fillRect(0, 0, W, H); }
      if (now > nextDark) { dark = 0.2 + R() * 0.24; nextDark = now + 620 + R() * 1900; }
      if (dark > 0.02) { g.fillStyle = `rgba(10,0,12,${dark})`; g.fillRect(0, 0, W, H); dark *= 0.45; }
    };
    const io = new IntersectionObserver(([e]) => { const on = e.isIntersecting; if (on && !seen) { size(); raf = requestAnimationFrame(frame); } if (!on) cancelAnimationFrame(raf); seen = on; });
    const ro = new ResizeObserver(() => { if (seen) size(); });
    io.observe(box); ro.observe(box);
    return () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); };
  }, [calm, paused]);
  return (
    <span className="ln-gate" aria-hidden="true">
      <i className="ln-lamp" />
      <canvas ref={canvas} />
      <i className="ln-holes ln-holes-t" /><i className="ln-holes ln-holes-b" />
    </span>
  );
}

/** The countdown before the film. It is also the button that stops the projector. */
export function Countdown({ paused, flip }: { paused: boolean; flip: () => void }) {
  const c = useCopy();
  return (
    <button type="button" className="ln-leader" aria-pressed={paused} aria-label={paused ? c.play : c.pause} onClick={flip}>
      <i className="ln-leader-hand" aria-hidden="true" />
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <path d="M0 60H120M60 0V120" /><circle cx="60" cy="60" r="50" /><circle cx="60" cy="60" r="42" />
        <text x="60" y="80">3</text><text x="60" y="80">2</text><text x="60" y="80">1</text>
      </svg>
      <span className="ln-leader-icon"><PauseIcon paused={paused} /></span>
    </button>
  );
}

/** One switch for the whole strip. */
export function useProjector() {
  const [paused, setPaused] = useState(false);
  return { paused, flip: () => setPaused((p) => !p) };
}
