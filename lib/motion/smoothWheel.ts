import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * Smooth scrolling for a mouse wheel, on pages with pinned scroll scenes. Fingers are left to the browser: a phone scrolls the page
 * off the main thread, so it stays smooth even while scripts are busy, and taking that over made it stutter. The pinned scenes read
 * the normal scroll position there. Returns the cleanup.
 */
export function startSmoothWheel(): () => void {
  const wants = (q: string) => window.matchMedia(q).matches;
  if (wants('(prefers-reduced-motion: reduce)') || !wants('(hover: hover) and (pointer: fine)')) return () => {};

  const lenis = new Lenis({
    duration: 1.15,
    easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
    wheelMultiplier: 1,
    lerp: 0.1,
    syncTouch: false,
  });
  // One animation loop for the site: GSAP's ticker drives Lenis, and the scroll scenes read the value Lenis is showing.
  lenis.on('scroll', ScrollTrigger.update);
  const tick = (time: number) => lenis.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);

  // A menu or dialog locks the page by setting overflow: hidden on the body. Pause while it does.
  const sync = () => { if (document.body.style.overflow === 'hidden') lenis.stop(); else lenis.start(); };
  sync();
  const lock = new MutationObserver(sync);
  lock.observe(document.body, { attributes: true, attributeFilter: ['style'] });

  return () => {
    lock.disconnect();
    gsap.ticker.remove(tick);
    lenis.destroy();
  };
}
