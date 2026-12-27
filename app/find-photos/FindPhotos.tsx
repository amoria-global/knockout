'use client';
import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { THEME_SCRIPT, useTheme, useThemedPage } from '@/lib/theme/theme';
import Navbar from '../components/navbar';
import XentriPayModal from '../components/XentriPayModal';
import Album, { Opening } from './Album';
import Claim from './Claim';
import { useFindCopy } from './copy';
import Gate from './Gate';
import Tray, { SavedCode } from './Tray';
import { usePhotos } from './usePhotos';
import Viewer from './Viewer';
import { DetailsWindow, ExtrasWindow, SelfieWindow, UnlockWindow } from './Windows';
import '../components/sizes.css';
import '../styles/base.css';
import '../styles/viewer.css';
import './find.css';

const Footer = dynamic(() => import('../components/footer'));

/**
 * Find My Photos. The mirror on the first screen, an album with its photos after it, and what belongs to buying and downloading.
 * usePhotos.ts holds everything it knows; the parts here only show it.
 */
export default function FindPhotos() {
  useThemedPage();
  const night = useTheme() === 'dark';
  const c = useFindCopy();
  const f = usePhotos(c.notices);
  const free = f.freeAlbumFlow !== 'idle';
  // A link opens its album by itself. Until it has, the page shows an album on its way, not a question somebody has to answer.
  const linked = useSearchParams().get('code')?.trim() || '';
  const [first, setFirst] = useState(true);
  useEffect(() => setFirst(false), []);
  const byLink = !f.isCodeSubmitted && ((first && !!linked) || (!free && (f.isLoadingAlbum || f.freeAlbumLoading) && !!linked && f.inviteCode.trim() === linked) || (f.freeAlbumFlow === 'otp' && f.freeAlbumLoading && !f.freeAlbumOtp));
  const pay = f.pendingPurchase;

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Navbar themed />
      <main className="ln fp" data-no-translate="">
        {byLink ? <Opening c={c} />
          : f.freeAlbumFlow === 'verified' || (!free && f.isCodeSubmitted) ? <Album f={f} c={c} />
            : free ? <Claim f={f} c={c} />
              : <Gate f={f} c={c} />}

        <Tray f={f} c={c} />
        <SavedCode f={f} c={c} />
        {f.selectedPhoto && <Viewer f={f} c={c} />}
        {f.isScanModalOpen && <SelfieWindow f={f} c={c} />}
        {f.freeCapWarnOpen && <ExtrasWindow f={f} c={c} />}
        {f.detailsOpen && <DetailsWindow f={f} c={c} />}
        {f.unlockOpen && <UnlockWindow f={f} c={c} />}
      </main>
      <Footer />

      {/* Its own words are English only: the site's word by word translator would mix two languages inside one sentence about money. */}
      {pay && (
        <div data-no-translate=""><XentriPayModal
          isOpen={f.xentriModalOpen}
          onClose={() => {
            f.setXentriModalOpen(false);
            f.setPendingPurchase(null);
            f.setPendingDonationAmount(0);
            // Extras of a free album: leaving without paying forgets them, so the next click starts from the selection as it is then.
            if (f.freeExtrasInFlight) {
              f.setFreeExtrasInFlight(null);
              f.setFreeStatusMsg(c.notices.payCancelled);
            }
          }}
          onSuccess={f.handlePurchaseSuccess}
          onError={(e) => f.setPurchaseNotice(e)}
          amount={pay.amount}
          currencyCode={pay.currencyCode}
          currencyId={pay.currencyId}
          paymentType={pay.multiAlbumItems && pay.multiAlbumItems.length > 1 ? 'multi_album_purchase' : 'album_purchase'}
          albumId={pay.albumId}
          photoIds={pay.photoIds}
          multiAlbumItems={pay.multiAlbumItems}
          buyerId={f.buyerId || undefined}
          onAlreadyPurchased={f.handleAlreadyPurchased}
          title={c.pay(pay.photoIds.length)}
          donationAmount={f.pendingDonationAmount > 0 ? f.pendingDonationAmount : undefined}
          showDonationPrompt
          onDonationAmountChange={(amt) => f.setPendingDonationAmount(amt)}
          darkMode={night}
        /></div>
      )}
    </>
  );
}
