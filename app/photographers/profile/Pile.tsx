'use client';
import { useEffect, useRef, useState } from 'react';
import Icon from '../../explore/Icon';
import { useCalm } from '../../landing/hooks';
import type { ProfileCopy } from './copy';

/**
 * The photos as prints in a pile, like on a photographer's table. Every few seconds the one on top is taken off to the side and slides in
 * under the others. A mouse over the pile or a tab in the background holds it still, and whoever asked for less motion sees it lie.
 */
export default function Pile({ prints, onOpen, c }: { prints: { src: string; title: string }[]; onOpen: (i: number) => void; c: ProfileCopy }) {
  const n = prints.length, calm = useCalm(), [top, setTop] = useState(0), [off, setOff] = useState(false), [held, setHeld] = useState(false), over = useRef(false);
  useEffect(() => {
    if (n < 2 || calm || held) return;
    let back: ReturnType<typeof setTimeout> | undefined;
    const t = setInterval(() => { if (over.current || document.hidden) return; setOff(true); back = setTimeout(() => { setTop((i) => (i + 1) % n); setOff(false); }, 520); }, 3600);
    return () => { clearInterval(t); if (back) { clearTimeout(back); setOff(false); } };
  }, [n, calm, held]);
  return (
    <div className="pho-pile" onPointerEnter={(e) => { over.current = e.pointerType === 'mouse'; }} onPointerLeave={() => { over.current = false; }}>
      {prints.map((p, i) => {
        const at = (i - top + n) % n;
        return (
          <button key={p.src} type="button" className="pho-print ck-keep-radius" style={{ zIndex: n - at }} data-at={Math.min(at, 3)} data-off={(off && at === 0) || undefined} tabIndex={at ? -1 : 0} aria-hidden={at > 0} aria-label={c.look(p.title)} onClick={() => onOpen(i)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.src} alt="" draggable={false} loading={i < 3 ? 'eager' : 'lazy'} />
          </button>
        );
      })}
      {n > 1 && !calm && <button type="button" className="pho-hold" aria-label={held ? c.go : c.stop} onClick={() => setHeld(!held)}><Icon name={held ? 'play' : 'pause'} size={18} /></button>}
    </div>
  );
}
