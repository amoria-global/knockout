'use client';
import { useState } from 'react';
import Icon from '../../explore/Icon';
import type { PeopleCopy } from './copy';
import { cutTo, faceOf, groundOf, sized } from './crop';

export interface CardPerson { id: string; name: string; face: string | null; city: string; kinds: string[]; href: string; work: string[]; booked?: boolean; verified?: boolean; jobs?: number; rating?: number; reviews?: number }

/** The frame is 4 wide and 5 high. */
const SHAPE = 0.8;

/**
 * One photographer: the face, large, and beside it the photos they took. A photo under the mouse or the finger fills the frame. What the
 * platform does not know (a rating, finished events, a check of the person) is not hinted at.
 */
export default function Card({ p, kept, onKeep, onBook, free, c, eager }: { p: CardPerson; kept: boolean; onKeep: () => void; onBook: () => void; free?: string; c: PeopleCopy; eager?: boolean }) {
  const [look, setLook] = useState<number | null>(null), [lost, setLost] = useState(false);
  const f = faceOf(p.face), ground = groundOf(p.face), letters = p.name.split(/\s+/).slice(0, 2).map((w) => Array.from(w)[0] ?? '').join('').toUpperCase();
  return (
    <article className="pc">
      <div className="pc-frame" data-look={look !== null || undefined} style={ground ? { background: ground } : undefined} onPointerLeave={() => setLook(null)}>
        {p.face && !lost
          ? <img className="pc-face" data-logo={ground ? '' : undefined} src={sized(p.face, 640)} alt="" style={f ? cutTo(f, SHAPE) : undefined} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} onError={() => setLost(true)} />
          : <span className="pc-letters" aria-hidden="true">{letters}</span>}
        {look !== null && <img className="pc-large" src={sized(p.work[look], 640)} alt="" />}
        <a className="pc-open" href={p.href} aria-label={c.open(p.name)} />
        {(p.booked || free) && <span className="pc-day" data-booked={p.booked || undefined}>{p.booked ? c.booked : free}</span>}
        {p.work.length > 0 && (
          <span className="pc-work">
            {p.work.map((w, i) => <button key={w} type="button" className="ck-keep-radius" aria-label={`${c.works(p.name)}, ${i + 1}`} aria-pressed={look === i} onPointerEnter={(e) => e.pointerType === 'mouse' && setLook(i)} onClick={() => setLook(look === i ? null : i)}><img src={sized(w, 128)} alt="" loading="lazy" decoding="async" onError={(e) => { e.currentTarget.parentElement!.style.display = 'none'; }} /></button>)}
          </span>
        )}
        <button type="button" className="pc-heart" aria-pressed={kept} aria-label={kept ? c.unkeep(p.name) : c.keep(p.name)} onClick={onKeep}><Icon name="heart" solid={kept} /></button>
      </div>
      <div className="pc-say">
        <h3><a href={p.href}>{p.name}</a>{p.verified && <span className="pc-ok" role="img" aria-label={c.verified} title={c.verified}><Icon name="check" size={13} /></span>}</h3>
        <p>{[p.city, p.kinds.slice(0, 2).map((k) => c.kindName(k)).join(', ')].filter(Boolean).join(' · ')}</p>
        {!!p.reviews && !!p.rating && <p className="pc-rate" aria-label={c.rated(p.rating.toFixed(1), p.reviews)}><b aria-hidden="true">★ {p.rating.toFixed(1)}</b> ({p.reviews})</p>}
        {!!p.jobs && <p>{c.jobs(p.jobs)}</p>}
        <button type="button" className="pc-book" aria-label={c.bookWho(p.name)} onClick={onBook}>{c.book}</button>
      </div>
    </article>
  );
}
