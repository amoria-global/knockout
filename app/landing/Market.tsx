'use client';
import { useEffect, useRef } from 'react';
import { useCopy } from './copy';

/** The marketplace has two doors: the people, and what they made. A details element, so it opens before any script has arrived. */
export default function Market() {
  const c = useCopy().hero, root = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const away = (e: Event) => { const el = root.current; if (el?.open && !el.contains(e.target as Node)) el.open = false; };
    const key = (e: KeyboardEvent) => { const el = root.current; if (e.key === 'Escape' && el?.open) { el.open = false; el.querySelector('summary')?.focus(); } };
    document.addEventListener('pointerdown', away); document.addEventListener('focusin', away); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('focusin', away); document.removeEventListener('keydown', key); };
  }, []);
  return (
    <details ref={root} className="ln-market">
      <summary className="ln-btn ln-btn-pink">{c.book}<svg viewBox="0 0 12 8" width="12" height="8" aria-hidden="true"><path d="M1.5 1.5 6 6l4.5-4.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg></summary>
      <div className="ln-market-list">
        <a href="/user/photographers">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.6-2.5h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" /><circle cx="12" cy="13" r="3.4" /></svg>
          <span><b>{c.people}</b><small>{c.peopleLine}</small></span>
        </a>
        <a href="/explore">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7V4.5h13.5V18H18" /><rect x="3.5" y="7" width="14" height="13" rx="1" /><path d="m9 10.6 4.6 2.9L9 16.4Z" /></svg>
          <span><b>{c.works}</b><small>{c.worksLine}</small></span>
        </a>
      </div>
    </details>
  );
}
