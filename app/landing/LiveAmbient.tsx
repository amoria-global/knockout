'use client';
import { useEffect, useState } from 'react';
import { useLive } from '@/lib/live/liveNow';
import { useCopy } from './copy';

/** What the whole page does when somebody goes live: one soft light round the edge, a dot on the tab icon, and one quiet announcement. */
export default function LiveAmbient() {
  const c = useCopy();
  const live = useLive();
  const on = live.phase === 'live' && !live.small;
  const title = live.items[live.pick]?.title ?? '';
  const [arrive, setArrive] = useState(false);

  // Once per visit, however many events go live.
  useEffect(() => {
    if (!on) return;
    try { if (sessionStorage.getItem('ck_live_arrived')) return; sessionStorage.setItem('ck_live_arrived', '1'); } catch { /* shown again next time */ }
    const start = window.setTimeout(() => setArrive(true), 50);
    const end = window.setTimeout(() => setArrive(false), 3200);
    return () => { window.clearTimeout(start); window.clearTimeout(end); };
  }, [on]);

  useEffect(() => {
    if (live.phase !== 'live') return;
    const links = [...document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]')];
    const before = links.map((l) => l.href);
    const img = new window.Image();
    let gone = false;
    img.onload = () => {
      if (gone) return;
      const cv = document.createElement('canvas'); cv.width = cv.height = 64;
      const g = cv.getContext('2d');
      if (!g) return;
      g.drawImage(img, 0, 0, 64, 64);
      g.beginPath(); g.arc(48, 48, 15, 0, 7); g.fillStyle = '#fff'; g.fill();
      g.beginPath(); g.arc(48, 48, 11, 0, 7); g.fillStyle = '#FF0033'; g.fill();
      const url = cv.toDataURL('image/png');
      links.forEach((l) => { l.href = url; });
    };
    img.src = '/logo-192.png';
    return () => { gone = true; links.forEach((l, i) => { l.href = before[i]; }); };
  }, [live.phase]);

  return (
    <>
      <p className="ln-hear" aria-live="polite">{live.phase === 'live' ? c.now.announce(title) : live.phase === 'ended' ? c.now.announceEnd(title) : ''}</p>
      {arrive && <div className="ln-arrive" aria-hidden="true" />}
    </>
  );
}
