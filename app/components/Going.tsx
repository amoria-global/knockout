'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useSiteCopy } from './siteCopy';
import './going.css';

interface Trip { key: number; name: string; /** Chosen in the phone menu, which covered the page: the place they go to is announced over the old one. */ menu: boolean }

/** The link a click follows inside this site, or null: a new tab, a download, another site and the page itself are no journey. */
export function linkOf(e: MouseEvent): HTMLAnchorElement | null {
  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
  const a = (e.target as Element | null)?.closest?.('a');
  if (!a || !a.href || (a.target && a.target !== '_self') || a.hasAttribute('download')) return null;
  const to = new URL(a.href, location.href);
  return to.origin === location.origin && to.pathname + to.search !== location.pathname + location.search ? a : null;
}

/**
 * Says at the touch that a link was followed. On a slow line the new page takes seconds, and until it is there the old one stood still as
 * if nothing had been pressed. A line runs under the upper edge for every link; from the phone menu the name of the next page stands on
 * the screen as well. It goes when the address has changed, or by itself if the journey never ends.
 */
export default function Going() {
  const { nav: c } = useSiteCopy();
  const here = `${usePathname()}?${useSearchParams()}`;
  const [trip, setTrip] = useState<Trip | null>(null), [slow, setSlow] = useState(false);
  const count = useRef(0);

  const [at, setAt] = useState(here);
  if (here !== at) { setAt(here); setTrip(null); }

  useEffect(() => {
    const click = (e: MouseEvent) => {
      const a = linkOf(e);
      if (!a) return;
      setSlow(false);
      setTrip({ key: ++count.current, name: (a.querySelector('b')?.textContent || a.textContent || '').trim(), menu: !!a.closest('.nv-sheet') });
    };
    // Back from another page with the browser's own memory: the journey is long over.
    const back = () => setTrip(null);
    // Before the link itself hears of it: it stops the click for everybody after.
    document.addEventListener('click', click, true);
    window.addEventListener('pageshow', back);
    window.addEventListener('popstate', back);
    return () => { document.removeEventListener('click', click, true); window.removeEventListener('pageshow', back); window.removeEventListener('popstate', back); };
  }, []);

  useEffect(() => {
    if (!trip) return;
    const late = setTimeout(() => setSlow(true), 5000), lost = setTimeout(() => setTrip(null), 30000);
    return () => { clearTimeout(late); clearTimeout(lost); };
  }, [trip]);

  if (!trip) return null;
  return (
    <div className="gg" data-no-translate="" key={trip.key}>
      <i className="gg-line" aria-hidden="true" />
      {trip.menu && (
        <div className="gg-next">
          <p className="gg-name" role="status"><span>{c.opening}</span> <b>{trip.name}</b></p>
          <p className="gg-slow">{slow && c.slowLine}</p>
          <div aria-hidden="true"><i /><i /><i /><i /></div>
        </div>
      )}
    </div>
  );
}
