'use client';

import { useEffect, useRef } from 'react';
import { WISH_VIDEO_CONSENT } from '@/lib/live/types';

/**
 * The last step of sending a video: shown after the sender taps Send, never before. "Agree and send" is the agreement the
 * backend stores with the time, and nothing leaves the device until it is pressed. Going back keeps the video.
 * The focus starts on the dialog itself, so a second press of Enter on Send cannot agree by accident.
 */
export function VideoConsentStep({ onAgree, onBack, zIndex = 100000 }: { onAgree: () => void; onBack: () => void; zIndex?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const done = useRef(false);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    return () => before?.focus?.();
  }, []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    e.stopPropagation(); // the composer behind it also closes on Escape
    if (e.key === 'Escape') onBack();
    if (e.key !== 'Tab') return;
    const stops = Array.from(box.current?.querySelectorAll<HTMLElement>('button') ?? []);
    const edge = e.shiftKey ? stops[0] : stops[stops.length - 1];
    if (document.activeElement === edge || document.activeElement === box.current) {
      e.preventDefault();
      (e.shiftKey ? stops[stops.length - 1] : stops[0])?.focus();
    }
  };

  const button = { flex: '1 1 140px', minHeight: 46, borderRadius: 999, fontSize: 15, fontWeight: 700, cursor: 'pointer', padding: '0 18px' } as const;
  return (
    <div
      onKeyDown={onKeyDown}
      style={{ position: 'fixed', inset: 0, zIndex, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, background: 'rgba(2, 10, 28, 0.72)' }}
    >
      <div
        ref={box}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="video-consent-title"
        aria-describedby="video-consent-text"
        data-testid="video-consent"
        style={{ width: '100%', maxWidth: 420, maxHeight: '100%', overflowY: 'auto', padding: '24px 22px', borderRadius: 20, background: '#fff', color: '#111827', boxShadow: '0 24px 60px rgba(0, 0, 0, 0.35)', outline: 'none', textAlign: 'left' }}
      >
        <h3 id="video-consent-title" style={{ margin: 0, fontSize: 19, fontWeight: 700, color: '#083A85' }}>
          One last step
        </h3>
        <p id="video-consent-text" style={{ margin: '12px 0 20px', fontSize: 15, lineHeight: 1.55, color: '#374151' }}>
          {WISH_VIDEO_CONSENT}
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button type="button" onClick={onBack} style={{ ...button, background: '#fff', color: '#374151', border: '1px solid #9ca3af' }}>
            Go back
          </button>
          <button
            type="button"
            onClick={() => {
              if (done.current) return; // a double tap sends once
              done.current = true;
              onAgree();
            }}
            style={{ ...button, background: '#083A85', color: '#fff', border: '1px solid #083A85' }}
          >
            Agree and send
          </button>
        </div>
      </div>
    </div>
  );
}
