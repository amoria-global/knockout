'use client';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { usePayCopy } from './payCopy';
import { Roll, celebrate } from './Stage';
import { useWindow } from './useWindow';
import '../sizes.css';
import '../../styles/base.css';
import './pay.css';

const TONES = { house: ['#a8156c', '#062a63', '#083A85'], good: ['#12b36f', '#03301f', '#0b7a4b'], bad: ['#d32743', '#38040f', '#b8001f'] };
/**
 * The look of the payment window for what comes before and after it: a gift that arrived, photos that were bought, a code to share, a sum
 * to give. {@code scene} stands in the light, large and in the round.
 */
export default function Frame({ night, tone = 'house', title, subtitle, money, controls, scene, mark, party, onClose, children }: { night: boolean; tone?: keyof typeof TONES; title: string; subtitle?: ReactNode; money?: string; /** Beside the sum. */ controls?: ReactNode; scene: ReactNode; /** A tick over the scene. */ mark?: boolean; /** Paper flies once. */ party?: boolean; onClose: () => void; children: ReactNode }) {
  const c = usePayCopy(), box = useRef<HTMLDivElement>(null), [a, b, d] = TONES[tone];
  useWindow(box, onClose);
  useEffect(() => { if (party) celebrate(); }, [party]);
  return (
    <div className="ln pay" data-night={night || undefined} data-no-translate="" style={{ '--t1': a, '--t2': b, '--t3': d } as CSSProperties} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} className="pay-ticket" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} data-face="method">
        <aside className="pay-stub">
          <h2>{title}</h2>{subtitle && <p>{subtitle}</p>}
          {money && <div className="pay-sum"><Roll text={money} />{controls}</div>}
          <div className="pay-scene" data-show="gift" aria-hidden="true">
            <div className="pay-waves"><i /><i /><i /></div>
            <div className="pay-obj pay-present"><div className="pay-float">{scene}</div></div>
            {mark && <span className="pay-seal"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" pathLength={1} /></svg></span>}
          </div>
        </aside>
        <div className="pay-room"><div className="pay-ask">{children}</div></div>
        <button type="button" className="pay-x" onClick={onClose} aria-label={c.close}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
      </div>
    </div>
  );
}
