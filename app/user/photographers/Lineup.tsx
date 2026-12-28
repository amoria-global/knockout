'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Icon from '../../explore/Icon';
import { useCalm, useSeen } from '../../landing/hooks';
import type { PeopleCopy } from './copy';
import { faceOf, sized } from './crop';
import type { Person } from './roster';

const TURN = 3800;

/**
 * Our photographers side by side, their heads level, in black and white. One stands at the front, in colour, with a name, a town and their
 * own photos: the finder closes in on the face, a soft flash, and the prints come out. They take turns until somebody chooses. The last place in the line is free: it is for the next photographer.
 * All sizes are worked out in directory.css from what crop.ts knows about each face, so nothing jumps when the page wakes up.
 */
export default function Lineup({ people, href, c }: { people: Person[]; href: (id: string) => string; c: PeopleCopy }) {
  const calm = useCalm(), box = useRef<HTMLDivElement>(null), seen = useSeen(box, { threshold: 0.3 });
  const [front, setFront] = useState(0), [runs, setRuns] = useState(true), [held, setHeld] = useState(false);
  const down = useRef<number | null>(null);
  /** A phone shows the first five only. */
  const [room, setRoom] = useState(people.length);
  useEffect(() => {
    const q = window.matchMedia('(max-width: 767px)'), t = window.matchMedia('(max-width: 1080px)');
    const fit = () => setRoom(Math.min(people.length, q.matches ? 5 : t.matches ? 7 : people.length));
    fit();
    q.addEventListener('change', fit); t.addEventListener('change', fit);
    return () => { q.removeEventListener('change', fit); t.removeEventListener('change', fit); };
  }, [people.length]);
  const at = Math.min(front, room - 1), walks = runs && !calm && !held && seen;
  useEffect(() => {
    if (!walks) return;
    const h = setTimeout(() => setFront((at + 1) % room), TURN);
    return () => clearTimeout(h);
  }, [walks, at, room]);
  const bring = (n: number) => { setRuns(false); setFront((n + room) % room); };

  return (
    <div ref={box} className="pl" role="group" aria-label={c.lineup} onPointerEnter={(e) => e.pointerType === 'mouse' && setHeld(true)} onPointerLeave={() => setHeld(false)}
      onTouchStart={(e) => { down.current = e.touches[0].clientX; }} onTouchEnd={(e) => { const by = down.current === null ? 0 : e.changedTouches[0].clientX - down.current; down.current = null; if (Math.abs(by) > 44) bring(at + (by < 0 ? 1 : -1)); }}>
      <ul style={{ '--n': room } as CSSProperties}>
        {people.map((p, i) => {
          const f = faceOf(p.face)!, on = i === at;
          return (
            <li key={p.id} data-on={on || undefined} style={{ '--x': f.x, '--y': f.y, '--fh': f.h, '--r': f.r, '--tall': f.tall, '--i': i } as CSSProperties}>
              <button type="button" className="ck-keep-radius" aria-label={c.front(p.name)} aria-expanded={on} onClick={() => bring(i)}><img src={sized(p.face, 828)} alt="" draggable={false} fetchPriority={i === 0 ? 'high' : 'auto'} decoding="async" /></button>
              <i className="pl-af" aria-hidden="true" />{!on && <span className="pl-peek" aria-hidden="true">{p.name}</span>}
              <div className="pl-say" inert={!on}>
                <a className="pl-name" href={href(p.id)}><b>{p.name}</b><span>{[p.city, p.kinds.map((k) => c.kindName(k)).join(', ')].filter(Boolean).join(' · ')}</span></a>
                {p.work.length > 0 && <span className="pl-work" role="img" aria-label={c.works(p.name)}>{p.work.map((w, k) => <img key={w} src={sized(w, 128)} style={{ '--k': k } as CSSProperties} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} />)}</span>}
                <a className="ln-btn ln-btn-2 ln-btn-pink" href={href(p.id)}>{c.see}</a>
              </div>
            </li>
          );
        })}
        <li className="pl-you"><a href="/user/auth/signup?userType=Photographer" aria-label={`${c.youLine} ${c.youGo}`}><Icon name="plus" size={26} /><b>{c.you}</b></a></li>
      </ul>
      {!calm && <button type="button" className="ln-pause" aria-label={runs ? c.stop : c.go} onClick={() => setRuns(!runs)}><Icon name={runs ? 'pause' : 'play'} size={16} solid={!runs} /></button>}
    </div>
  );
}
