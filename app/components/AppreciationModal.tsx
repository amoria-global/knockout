'use client';
import { useEffect, useState } from 'react';
import Frame from './payments/Frame';
import { usePayCopy } from './payments/payCopy';

/**
 * Thanks, after a gift or a donation has been paid. On the live page it goes by itself after eight seconds so that nobody misses the
 * stream; the clock waits while the pointer or the keyboard is in it. autoCloseMs 0 keeps it until it is closed.
 */
export type AppreciationType = 'gift' | 'donation';
export interface AppreciationModalProps { isOpen: boolean; onClose: () => void; type: AppreciationType; amount: number; currencyCode?: string; recipientName?: string; /** The gift itself. */ emblem?: string; autoCloseMs?: number; night?: boolean }

export default function AppreciationModal(p: AppreciationModalProps) { return p.isOpen ? <Thanks key={p.type} {...p} /> : null; }

function Thanks({ onClose, type, amount, currencyCode = 'RWF', recipientName, emblem, autoCloseMs = 8000, night = true }: AppreciationModalProps) {
  const c = usePayCopy(), t = c.after, gift = type === 'gift', [held, setHeld] = useState(false);
  useEffect(() => { if (!autoCloseMs || held) return; const id = window.setTimeout(onClose, autoCloseMs); return () => window.clearTimeout(id); }, [autoCloseMs, held, onClose]);
  return (
    <div onPointerMove={() => setHeld(true)} onKeyDown={() => setHeld(true)}>
      <Frame night={night} tone="good" party mark title={gift ? t.giftTitle : t.giveTitle} money={amount > 0 ? (currencyCode === 'USD' ? `$${amount.toLocaleString('en-US')}` : `${currencyCode} ${amount.toLocaleString('en-US')}`) : undefined} scene={<span data-x={emblem ?? (gift ? '🎁' : '❤️')} />} onClose={onClose}>
        <div className="pay-say" role="status"><h3 tabIndex={-1}>{gift ? t.giftHead : t.giveHead}</h3><p>{gift ? t.gift(recipientName) : c.loveLine}</p><div className="pay-acts"><button type="button" className="ln-btn ln-btn-pink" onClick={onClose}>{t.done}</button></div></div>
      </Frame>
    </div>
  );
}
