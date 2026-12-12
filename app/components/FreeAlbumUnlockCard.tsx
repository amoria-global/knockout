'use client';

import React, { useEffect, useState } from 'react';
import XentriPayModal from './XentriPayModal';
import {
  getFreeAlbumUnlockQuote,
  isArchivedMessage,
  type FreeAlbumUnlockQuote,
} from '@/lib/APIs/public/free-album-unlock/route';

interface Props {
  /** The album's code or public link token, as the viewer entered or opened it. */
  code: string;
  /** The error the page is showing. The card appears only when it says the album is archived. */
  message: string;
  /** Opens the album again after the payment settled. */
  onUnlocked: () => void;
}

/**
 * An archived free album can be opened again by paying the archive fee. The card asks the server what the fee is
 * (never hard coded here) and stays hidden when the album cannot be unlocked, so a wrong code shows nothing extra.
 */
export default function FreeAlbumUnlockCard({ code, message, onUnlocked }: Props) {
  const [quote, setQuote] = useState<FreeAlbumUnlockQuote | null>(null);
  const [open, setOpen] = useState(false);
  const archived = isArchivedMessage(message);

  useEffect(() => {
    setQuote(null);
    if (!archived || !code) return;
    let cancelled = false;
    getFreeAlbumUnlockQuote(code)
      .then((res) => {
        if (!cancelled && res.success && res.data && Number(res.data.fee) > 0) setQuote(res.data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [archived, code]);

  if (!archived || !quote) return null;
  const price = `${Number(quote.fee).toLocaleString()} ${quote.currency}`;

  return (
    <div
      role="region"
      aria-label="Unlock this album"
      style={{
        marginTop: 12,
        padding: '14px 16px',
        borderRadius: 14,
        border: '1px solid rgba(242,12,143,0.45)',
        background: 'rgba(8,58,133,0.35)',
        color: '#fff',
      }}
    >
      <p style={{ margin: '0 0 4px', fontWeight: 600, fontSize: 15 }}>This album is archived</p>
      <p style={{ margin: '0 0 12px', fontSize: 13.5, opacity: 0.85 }}>
        Albums close after 6 months. Pay the archive fee of {price} to open it again for another 6 months.
      </p>
      <button
        type="button"
        className="fr-btn-brand"
        onClick={() => setOpen(true)}
        style={{ width: '100%' }}
      >
        Unlock for {price}
      </button>
      <XentriPayModal
        isOpen={open}
        onClose={() => setOpen(false)}
        onSuccess={() => {
          setOpen(false);
          onUnlocked();
        }}
        amount={Number(quote.fee)}
        currencyCode={quote.currency}
        currencyId=""
        paymentType="free_album_unlock"
        unlockCode={code}
        title="Unlock album"
        darkMode
      />
    </div>
  );
}
