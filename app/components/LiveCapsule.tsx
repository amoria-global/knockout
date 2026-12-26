'use client';
import Image from 'next/image';
import { useState } from 'react';
import { pickLive, sizeLive, useLive, watchHref } from '@/lib/live/liveNow';
import { useLanguage } from '../providers/LanguageProvider';
import { useSiteCopy } from './siteCopy';
import Sparks from './Sparks';

/** The tally light in the navbar: lit while a public event is live, amber-pink while one is about to start, quiet after it ends. */
export default function LiveCapsule({ onOpen }: { onOpen?: () => void }) {
  const { nav: c } = useSiteCopy();
  const { locale } = useLanguage();
  const live = useLive();
  const [open, setOpen] = useState(false);
  const it = live.items[live.pick] ?? live.items[0];
  if (live.phase === 'none' || !it) return null;
  const word = live.phase === 'live' ? c.live : live.phase === 'soon' ? c.soon : c.ended;
  const viewers = live.viewers[it.id];
  const time = it.startsAt ? new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(it.startsAt) : null;

  return (
    <div className="lc" data-phase={live.phase} data-pop="" onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false); }}>
      <button type="button" className="lc-btn" data-small={live.small || undefined} aria-expanded={open} aria-label={`${word}: ${it.title}`} onClick={() => { onOpen?.(); setOpen(!open); }}>
        <i aria-hidden="true" /><b>{word}</b>{!live.small && <span>{it.title}</span>}
        {live.items.length > 1 && <em>{live.items.length}</em>}
      </button>
      {open && (
        <div className="lc-panel">
          <div className="lc-pic">{it.cover ? <Image src={it.cover} alt="" fill sizes="340px" /> : null}<b><i aria-hidden="true" />{word}</b></div>
          <p className="lc-title">{it.title}</p>
          <p className="lc-line">
            {live.phase === 'live' ? (viewers ? c.watching(viewers) : c.openNow) : live.phase === 'soon' ? (time ? c.startsAt(time) : c.soon) : c.endedLine}
          </p>
          <div className="lc-go">
            <a href={watchHref(it.id)}>{live.phase === 'live' ? c.watch : c.openEvent}{live.phase === 'live' && <Sparks n={5} />}</a>
            {live.items.length > 1 && (
              <span>
                <button type="button" aria-label={c.prev} onClick={() => pickLive(live.pick - 1)}>‹</button>
                {live.pick + 1} / {live.items.length}
                <button type="button" aria-label={c.next} onClick={() => pickLive(live.pick + 1)}>›</button>
              </span>
            )}
          </div>
          {live.phase === 'live' && <button type="button" className="lc-small" onClick={() => { sizeLive(!live.small); setOpen(false); }}>{live.small ? c.bigger : c.smaller}</button>}
        </div>
      )}
    </div>
  );
}
