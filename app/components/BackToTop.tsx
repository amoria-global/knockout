'use client';
import { useEffect, useState } from 'react';

/** A small way back up. It comes only while the visitor scrolls up, and leaves again when they stop, so it never sits on the page's content. */
export default function BackToTop() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let last = window.scrollY, up = 0, timer = 0;
    const hide = () => setOn(false);
    const onScroll = () => {
      const y = window.scrollY;
      up = y < last ? up + last - y : 0;
      last = y;
      window.clearTimeout(timer);
      if (y > 900 && up > 60) { setOn(true); timer = window.setTimeout(hide, 2200); } else if (up === 0 || y <= 900) hide();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); window.clearTimeout(timer); };
  }, []);
  return (
    <>
      <button type="button" className="btt" data-on={on || undefined} tabIndex={on ? 0 : -1} aria-hidden={!on} aria-label="Back to top"
        onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 13V1.5M1.8 6.6 7 1.4l5.2 5.2" /></svg>
      </button>
      <style>{`
        .btt { position: fixed; right: 10px; bottom: 14px; z-index: 45; width: var(--ck-icon, 36px); height: var(--ck-icon, 36px); display: grid; place-items: center; padding: 0; color: #083A85; background: #fff; border: 1px solid #c6d2e4; box-shadow: 0 4px 14px -4px rgba(5,32,71,.35); cursor: pointer; opacity: 0; visibility: hidden; transform: translateY(10px); transition: opacity .2s, transform .2s, visibility .2s; }
        .btt[data-on] { opacity: 1; visibility: visible; transform: none; }
        .btt:hover { background: #083A85; color: #fff; }
        .btt:focus-visible { outline: 3px solid #F20C8F; outline-offset: 2px; }
        @media print { .btt { display: none; } }
      `}</style>
    </>
  );
}
