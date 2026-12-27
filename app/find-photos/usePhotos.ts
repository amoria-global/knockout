'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { getAlbumByCode, type AlbumPhoto } from '@/lib/APIs/public/get-album/route';
import { uploadSelfieForRecognition, type MatchedPhoto } from '@/lib/APIs/customer/facial-recognition/route';
import { getCurrencyRates, type CurrencyRate } from '@/lib/APIs/public/get-currency-rates/route';
import { recordAlbumPurchase } from '@/lib/APIs/payments/xentripay';
import { identifyAlbumBuyer } from '@/lib/APIs/public/identify-buyer/route';
import { unlockAlbumPhotos } from '@/lib/APIs/public/unlock-photos/route';
import { getDeviceId } from '@/lib/fingerprint';
import { requestFreeAlbumAccess } from '@/lib/APIs/public/request-free-access/route';
import { verifyFreeAlbumAccess } from '@/lib/APIs/public/verify-free-access/route';
import { useCountdown } from '@/lib/useCountdown';
import { localDeadline, refusalFrom, sentFromResponse } from '@/lib/otp';
import {
  getFreeAlbum,
  getPublicFreeAlbum,
  logFreeAlbumDownload,
  type FreeAlbumPhoto,
} from '@/lib/APIs/public/get-free-album/route';
import { API_CONFIG, API_ENDPOINTS } from '@/lib/api/config';
import type { Notices } from './copy';
import { asJpeg } from './selfie';

// Photo shape used throughout the page, augmented with album-purchase fields
export type PhotoItem = {
  id: string;
  /** Grid-sized image (server thumbnail when one exists). */
  url: string;
  /** Full-resolution image for the lightbox; falls back to url. */
  fullUrl?: string;
  alt: string;
  price?: number;
  albumId?: string;
  albumType?: string;
  currencyAbbreviation?: string;
  currencyId?: string;
  isPurchased?: boolean;
  /** The event it is from: a search looks through many. The server names no photographer in a search, on purpose. */
  eventTitle?: string;
  /** The photographer's name is in the picture already. */
  signed?: boolean;
  /** Its shape, when the server knows it, so that the sheet keeps its place before it has loaded. */
  width?: number;
  height?: number;
};

// Build a full URL from an API endpoint path (respects proxy in production)
function apiUrl(path: string): string {
  const base = API_CONFIG.baseUrl.replace(/\/$/, '');
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${base}${p}`;
}

// Per-viewer identifier persisted in localStorage. Stamped into every preview
// image the user sees so that any screenshot/leak can be traced back to the
// specific browser that viewed it. Prefers buyerId once we know one, otherwise
// falls back to a per-device random id. This is NOT a security token - the
// server only uses it as watermark text.
function getViewerId(buyerId?: string | null): string {
  if (buyerId) return `B${buyerId.slice(0, 8)}`;
  if (typeof window === 'undefined') return 'anon';
  try {
    let id = window.localStorage.getItem('photoViewerId');
    if (!id) {
      id = 'V' + Math.random().toString(36).slice(2, 10).toUpperCase();
      window.localStorage.setItem('photoViewerId', id);
    }
    return id;
  } catch {
    return 'anon';
  }
}

// Append viewer/purchase context to preview URLs so the backend can:
//   - stamp the viewer id into the pixels (traceability)
//   - detect purchase status and serve a CLEAR watermarked preview instead of
//     the pixelated mosaic that unpaid users see
// Leaves non-preview URLs untouched.
export function stampPreviewUrl(
  url: string | undefined,
  viewerId: string,
  purchase?: { buyerId?: string | null; refid?: string | null },
): string | undefined {
  if (!url) return url;
  if (!url.includes('/api/photos/') || !url.includes('/preview')) return url;
  const params = new URLSearchParams();
  params.set('v', viewerId);
  if (purchase?.buyerId) params.set('buyerId', purchase.buyerId);
  if (purchase?.refid) params.set('refid', purchase.refid);
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}${params.toString()}`;
}

/**
 * Everything Find My Photos knows and does: opening an album by its code, the face search, free albums with their limit and paid extras,
 * buying, unlocking and downloading. It draws nothing; FindPhotos.tsx does. The rules about money are in docs/PAYMENTS.md.
 */
export function usePhotos(w: Notices) {
  const searchParams = useSearchParams();

  // Invite code flow
  const [inviteCode, setInviteCode] = useState('');
  // Opened from an event's Find Photos button (?eventId=...): the search is for that event only, until the person widens it.
  const [scopeEventId, setScopeEventId] = useState<string | null>(() => searchParams.get('eventId')?.trim() || null);
  const scopeTitle = searchParams.get('eventTitle')?.trim() || null;
  const [inviteError, setInviteError] = useState('');
  const [isCodeSubmitted, setIsCodeSubmitted] = useState(false);
  const [isLoadingAlbum, setIsLoadingAlbum] = useState(false);

  // Photo grid
  const [allPhotos, setAllPhotos] = useState<PhotoItem[]>([]);
  const [displayedPhotos, setDisplayedPhotos] = useState<PhotoItem[]>([]);
  const [isFiltered, setIsFiltered] = useState(false);

  // Multi-select album purchase state
  const [selectedPhotoIds, setSelectedPhotoIds] = useState<Set<string>>(new Set());
  // Multi-select state for the verified-free-album view (separate from the
  // main photo grid above because that flow uses a different data shape:
  // FreeAlbumPhoto[] vs PhotoItem[]). Both flows share the same bottom
  // action-bar pattern via inline render checks.
  const [selectedFreePhotoIds, setSelectedFreePhotoIds] = useState<Set<string>>(new Set());
  const [purchaseRefid, setPurchaseRefid] = useState<string | null>(null);
  const [xentriModalOpen, setXentriModalOpen] = useState(false);
  const [pendingPurchase, setPendingPurchase] = useState<{
    // For single-album buys this is the gallery being charged. For multi-album
    // buys this stays as the FIRST item's albumId (used as a fallback for
    // download-loop calls that need *some* albumId; the per-photo download
    // resolves auth via refid which now spans all rows in the multi-album set).
    albumId: string;
    photoIds: string[];
    amount: number;
    currencyId: string;
    currencyCode: string;
    // Populated only when the buyer's selection spans multiple photographers.
    // One item per gallery; backend creates N AlbumPurchase rows sharing one
    // refid so each photographer gets the right slice of revenue.
    multiAlbumItems?: { albumId: string; photoIds: string[]; amount: number; currencyId: string }[];
    // Per-photo lookup so the auto-download loop can pick the right albumId
    // for each photoId without re-grouping (different photos came from
    // different galleries in the multi-album case).
    photoAlbumMap?: Record<string, string>;
  } | null>(null);
  const [purchaseNotice, setPurchaseNotice] = useState<string | null>(null);
  const [pendingDonationAmount, setPendingDonationAmount] = useState(0);

  // Persistent buyer identity (one per album) - mirrors anonymous-viewer pattern
  const [buyerId, setBuyerId] = useState<string | null>(null);
  // Album whose purchase continues as a guest after VERIFY_EMAIL (no buyerId).
  const [guestCheckoutAlbumId, setGuestCheckoutAlbumId] = useState<string | null>(null);
  const [buyerAlbumId, setBuyerAlbumId] = useState<string | null>(null);
  // "Your Details" modal
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsName, setDetailsName] = useState('');
  const [detailsEmail, setDetailsEmail] = useState('');
  // Phone is deliberately NOT collected here any more: identity is name +
  // email only, and the payment step asks for the mobile-money number where
  // it is actually charged. Asking twice read as two separate payments.
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  // Pending photos to buy, held while details modal is open
  const pendingBuyRef = useRef<PhotoItem[] | null>(null);

  // "Unlock my photos" modal - for returning buyers who paid before and want
  // to re-download with either the emailed unlock code or their email.
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [unlockMode, setUnlockMode] = useState<'code' | 'email'>('code');
  const [unlockCodeInput, setUnlockCodeInput] = useState('');
  const [unlockEmailInput, setUnlockEmailInput] = useState('');
  const [unlockLoading, setUnlockLoading] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  // Most-recent unlock code from a successful purchase (shown in the success
  // banner so the buyer can copy it before navigating away).
  const [recentUnlockCode, setRecentUnlockCode] = useState<string | null>(null);

  // Scan modal
  const [isScanModalOpen, setIsScanModalOpen] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Camera selfie
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraRefused, setCameraRefused] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Image viewer modal
  const [selectedPhoto, setSelectedPhoto] = useState<PhotoItem | null>(null);

  // Album metadata for payment
  const [albumCurrencySymbol, setAlbumCurrencySymbol] = useState('');
  // Live "1 USD = X local" rates, keyed by both currency id and abbreviation
  // so any photo field shape can resolve. Loaded once on mount; used to
  // normalize multi-album totals to USD when slices span different currencies.
  const [currencyRates, setCurrencyRates] = useState<Record<string, CurrencyRate>>({});

  // Free album flow state (DO NOT modify existing state above)
  const [freeAlbumFlow, setFreeAlbumFlow] = useState<'idle' | 'email' | 'otp' | 'verified'>('idle');
  const [freeAlbumEmail, setFreeAlbumEmail] = useState('');
  const [freeAlbumId, setFreeAlbumId] = useState('');
  const [freeAlbumTitle, setFreeAlbumTitle] = useState('');
  const [freeAlbumPhotographer, setFreeAlbumPhotographer] = useState('');
  const [freeAlbumPhotos, setFreeAlbumPhotos] = useState<FreeAlbumPhoto[]>([]);
  const [freeAlbumExpiresAt, setFreeAlbumExpiresAt] = useState('');
  const [freeAlbumError, setFreeAlbumError] = useState('');
  const [freeAlbumLoading, setFreeAlbumLoading] = useState(false);
  // A public free album opens with the link alone: no code check, no viewer session, nothing to log.
  const [freeAlbumPublic, setFreeAlbumPublic] = useState(false);
  const [freeAlbumOtp, setFreeAlbumOtp] = useState('');
  // The server decides tries, locks and the resend gap; these only hold what it said.
  const [freeAttemptsLeft, setFreeAttemptsLeft] = useState<number | null>(null);
  const [freeShake, setFreeShake] = useState(0);
  const [freeLockedUntil, setFreeLockedUntil] = useState<number | null>(null);
  const [freeResendAt, setFreeResendAt] = useState<number | null>(null);
  const freeSubmitting = useRef(false);
  const freeLockSeconds = useCountdown(freeLockedUntil);
  const freeResendSeconds = useCountdown(freeResendAt);
  // Cap + pay-for-extras: when an album has maxFreeDownloads set, the first
  // `cap` selected photos are free and the remainder requires payment at
  // `pricePerExtraImage` each (existing paid-album XentriPay flow).
  const [freeAlbumMax, setFreeAlbumMax] = useState<number | null>(null);
  const [freeAlbumPricePerExtra, setFreeAlbumPricePerExtra] = useState<number>(0);
  const [freeAlbumCurrencyId, setFreeAlbumCurrencyId] = useState<string>('');
  const [freeAlbumCurrencyAbbr, setFreeAlbumCurrencyAbbr] = useState<string>('');
  const [freeIsProcessing, setFreeIsProcessing] = useState(false);
  const [freeStatusMsg, setFreeStatusMsg] = useState('');
  // When the XentriPayModal opens for free-album extras (not paid-album
  // photos), this captures the in-flight overflow + full-selection ids so
  // handlePurchaseSuccess can route the post-payment download through the
  // free-album direct-URL path instead of the paid-album backend path.
  // Cleared on modal close or onSuccess.
  const [freeExtrasInFlight, setFreeExtrasInFlight] = useState<{
    overflowIds: string[];
    allSelectedIds: string[];
  } | null>(null);
  // Photos this email has already free-downloaded (cumulative) or purchased
  // on this album. returned by the backend on verify/getFreeAlbum. Renders
  // a ✓ OWNED badge, never counts against the free cap, always free to
  // re-download.
  const [freeAcquiredIds, setFreeAcquiredIds] = useState<Set<string>>(new Set());
  // One-shot "you're about to use a paid extra" warning modal. fires the
  // first time the user's selection (minus OWNED) crosses the free cap.
  const [freeCapWarnShown, setFreeCapWarnShown] = useState(false);
  const [freeCapWarnOpen, setFreeCapWarnOpen] = useState(false);

  // Links sent before this change carry ?email=<recipient>. It is captured
  // once here and then taken off the address bar, because leaving it there
  // keeps a real person's email in browser history, in the referrer of every
  // outbound request, and in whatever the link gets pasted into.
  //
  // The capture is a ref rather than a re-read of the URL: the auto-verify
  // below reads this inside an async callback, long after the scrub has run,
  // and it must not depend on how the framework snapshots search params.
  // replaceState edits the entry in place, so Back does not restore it.
  const legacyEmailRef = useRef<string | null>(
    typeof window === 'undefined'
      ? null
      : new URL(window.location.href).searchParams.get('email'),
  );
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has('email')) return;
    url.searchParams.delete('email');
    window.history.replaceState(null, '', url.toString());
  }, []);

  // Auto-fill invite code from URL param and load album (e.g. /find-my-photos?code=ABC123)
  useEffect(() => {
    const codeFromUrl = searchParams.get('code');
    if (codeFromUrl && !inviteCode) {
      setInviteCode(codeFromUrl);
      setIsLoadingAlbum(true);
      getAlbumByCode(codeFromUrl).then(response => {
        if (response.success && response.data) {
          if (response.data.albumType === 'free' && response.data.accessMode === 'PUBLIC') {
            setFreeAlbumPublic(true);
            setFreeAlbumLoading(true);
            getPublicFreeAlbum(codeFromUrl).then((pub) => {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const d = pub.success ? (pub.data as any) : null;
              if (d?.photos) {
                setFreeAlbumId(d.id || '');
                setFreeAlbumPhotos(d.photos);
                if (d.title) setFreeAlbumTitle(d.title);
                if (d.photographerName) setFreeAlbumPhotographer(d.photographerName);
                if (d.expiresAt) setFreeAlbumExpiresAt(d.expiresAt);
                setFreeAlbumFlow('verified');
              } else {
                setFreeAlbumError(pub.error || w.badLink);
              }
              setFreeAlbumLoading(false);
            }).catch(() => {
              setFreeAlbumError(w.openFailed);
              setFreeAlbumLoading(false);
            });
            return;
          }
          if (response.data.albumType === 'free') {
            setFreeAlbumId(response.data.albumId || response.data.eventId || '');
            setFreeAlbumTitle(response.data.eventTitle || response.data.title || '');
            setFreeAlbumPhotographer(response.data.photographerName || '');
            // The access code IS the proof of ownership — it was emailed to
            // the recipient, and the server resolves who that is. Invitation
            // links no longer carry an email, so auto-verify runs on the code
            // alone. Links already in inboxes still carry one: it is honoured
            // for this verification and then scrubbed from the address bar
            // below, so a real person's email stops travelling through
            // history, referrers and pasted links.
            const emailFromUrl = legacyEmailRef.current;
            {
              if (emailFromUrl) setFreeAlbumEmail(emailFromUrl);
              setFreeAlbumFlow('otp');
              setFreeAlbumLoading(true);
              // Auto-submit: use the access code itself as the OTP (proves email ownership)
              verifyFreeAlbumAccess(codeFromUrl, emailFromUrl ?? '', codeFromUrl).then((verifyRes) => {
                if (verifyRes.success && verifyRes.data) {
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  const d = verifyRes.data as any;
                  setFreeAlbumId(d.albumId || '');
                  applyFreeAlbumPricing(d);
                  if (d.photos?.length) {
                    setFreeAlbumPhotos(d.photos);
                    if (d.title) setFreeAlbumTitle(d.title);
                    if (d.photographerName) setFreeAlbumPhotographer(d.photographerName);
                    if (d.expiresAt) setFreeAlbumExpiresAt(d.expiresAt);
                    setFreeAlbumFlow('verified');
                    // Pull cap/price authoritatively if verify omitted them.
                    if (d.maxFreeDownloads == null && d.pricePerExtraImage == null) {
                      const aid = d.albumId || '';
                      if (aid) {
                        getFreeAlbum(aid).then(extra => {
                          if (extra.success && extra.data) applyFreeAlbumPricing(extra.data);
                        }).catch(() => {});
                      }
                    }
                  } else {
                    // No photos in response - fall back to OTP screen
                    setFreeAlbumOtp(codeFromUrl);
                    if (!emailFromUrl) setFreeAlbumFlow('email');
                  }
                } else {
                  // Auto-verify failed. With an address in hand the OTP
                  // screen is usable — it can show the masked address and
                  // resend to it. Without one it is a dead end: nothing to
                  // mask, and Resend has nowhere to send. Links no longer
                  // carry an email, so that is now the common case; fall
                  // back to the email-entry screen, which works, and say
                  // what actually went wrong instead of blanking it.
                  if (emailFromUrl) {
                    setFreeAlbumError(verifyRes.error || '');
                  } else {
                    setFreeAlbumFlow('email');
                  }
                }
                setFreeAlbumLoading(false);
              }).catch(() => {
                // Same dead end on a network failure.
                if (!emailFromUrl) setFreeAlbumFlow('email');
                setFreeAlbumLoading(false);
              });
            }
            return;
          }
          // The verify response carries the gallery title + photographer for
          // every album type, but only the free flow captured them. The paid
          // path dropped both - so the gallery hero said "Event Gallery" and
          // the preview watermark fell back to "PREVIEW" instead of the
          // photographer's name.
          if (response.data.title) setFreeAlbumTitle(response.data.title);
          if (response.data.photographerName) setFreeAlbumPhotographer(response.data.photographerName);
          if (response.data.pricing?.currencySymbol) setAlbumCurrencySymbol(response.data.pricing.currencySymbol);
          const perPhotoPrice = response.data.pricing?.pricePerImage ?? response.data.pricePerPhoto;
          const albumCurAbbr = response.data.pricing?.currencyAbbreviation;
          const albumCurId = response.data.pricing?.currencyId;
          const resolvedAlbumId = response.data.albumId;
          const photos = (response.data.photos ?? []).map((p: AlbumPhoto) => ({
            id: p.id,
            // Grid loads the server thumbnail; the lightbox gets the
            // original. Locked paid photos have url=null, so both resolve
            // to the thumb - originals only leave via the purchase path.
            url: p.thumbnailUrl || p.url || '',
            fullUrl: p.url || p.previewUrl || p.thumbnailUrl || '',
            alt: p.alt || p.eventTitle || 'Event photo',
            signed: p.signed,
            width: p.width,
            height: p.height,
            price: p.price ?? perPhotoPrice,
            albumId: resolvedAlbumId,
            albumType: response.data?.albumType,
            currencyAbbreviation: albumCurAbbr,
            currencyId: albumCurId,
          }));
          setAllPhotos(photos);
          setDisplayedPhotos(photos);
          setIsCodeSubmitted(true);
        } else {
          setInviteError(!response.error || /^invalid .*code/i.test(response.error) ? w.badCode : response.error);
        }
      }).catch(() => {
        setInviteError(w.loadFailed);
      }).finally(() => {
        setIsLoadingAlbum(false);
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Pick up prior purchase refid/buyerId from the URL so purchases persist
  useEffect(() => {
    const refidFromUrl = searchParams.get('refid');
    if (refidFromUrl && !purchaseRefid) {
      setPurchaseRefid(refidFromUrl);
    }
    const buyerFromUrl = searchParams.get('buyerId');
    const albumFromUrl = searchParams.get('albumId');
    if (buyerFromUrl && !buyerId) {
      setBuyerId(buyerFromUrl);
      if (albumFromUrl) setBuyerAlbumId(albumFromUrl);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // When we know the album (either from invite-code or after a scan), load any
  // saved buyerId for that album from localStorage so returning visitors are recognized.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    // Derive a candidate albumId from displayed photos if not already set
    let albumIdCandidate = buyerAlbumId;
    if (!albumIdCandidate) {
      const first = displayedPhotos.find(p => p.albumId);
      if (first?.albumId) albumIdCandidate = first.albumId;
    }
    if (!albumIdCandidate || (buyerId && buyerAlbumId === albumIdCandidate)) return;
    try {
      const stored = localStorage.getItem(`album_buyer_id:${albumIdCandidate}`);
      if (stored) {
        setBuyerId(stored);
        setBuyerAlbumId(albumIdCandidate);
      }
    } catch {}
    // Auto-fill saved buyer details for the modal
    try {
      const details = localStorage.getItem('album_buyer_details');
      if (details) {
        // Older saves may carry a phone; it is read-tolerated and ignored.
        const parsed = JSON.parse(details) as { name?: string; email?: string; phone?: string };
        if (parsed.name && !detailsName) setDetailsName(parsed.name);
        if (parsed.email && !detailsEmail) setDetailsEmail(parsed.email);
      }
    } catch {}
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayedPhotos, buyerAlbumId]);

  const handleInviteSubmit = async () => {
    if (!inviteCode.trim()) {
      setInviteError(w.enterCode);
      return;
    }
    setInviteError('');
    setIsLoadingAlbum(true);
    try {
      const response = await getAlbumByCode(inviteCode.trim());
      if (response.success && response.data) {
        if (response.data.albumType === 'free') {
          setFreeAlbumId(response.data.albumId || response.data.eventId || '');
          setFreeAlbumTitle(response.data.title || '');
          setFreeAlbumPhotographer(response.data.photographerName || '');
          setFreeAlbumFlow('email');
          return;
        }
        if (response.data.pricing?.currencySymbol) setAlbumCurrencySymbol(response.data.pricing.currencySymbol);
        const perPhotoPrice = response.data.pricing?.pricePerImage ?? response.data.pricePerPhoto;
        // Same capture as the auto-verify path: title + photographer feed the
        // gallery hero and the preview watermark.
        if (response.data.title) setFreeAlbumTitle(response.data.title);
        if (response.data.photographerName) setFreeAlbumPhotographer(response.data.photographerName);
        // Carry album-level identifiers onto every PhotoItem. Without these the
        // Download button's purchased-photo branch can't fire (it requires
        // photo.albumId), and the buy flow can't resolve a currency/album.
        const albumId = response.data.albumId;
        const albumType = response.data.albumType;
        const currencyId = response.data.pricing?.currencyId;
        const currencyAbbreviation = response.data.pricing?.currencyAbbreviation;
        const photos = (response.data.photos ?? []).map((p: AlbumPhoto) => ({
          id: p.id,
          url: p.thumbnailUrl || p.url || '',
          fullUrl: p.url || p.previewUrl || p.thumbnailUrl || '',
          alt: p.alt || p.eventTitle || 'Event photo',
          signed: p.signed,
          width: p.width,
          height: p.height,
          price: p.price ?? perPhotoPrice,
          albumId,
          albumType,
          currencyId,
          currencyAbbreviation,
        }));
        setAllPhotos(photos);
        setDisplayedPhotos(photos);
        setIsCodeSubmitted(true);
      } else {
        setInviteError(!response.error || /^invalid .*code/i.test(response.error) ? w.badCode : response.error);
      }
    } catch {
      setInviteError(w.loadFailed);
    } finally {
      setIsLoadingAlbum(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => takeFile(e.target.files?.[0]);
  /** A photo from the file picker, or dropped on the mirror. */
  const takeFile = async (chosen: File | undefined) => {
    if (!chosen) return;
    stopCamera();
    setCameraRefused(false);
    setScanError(null);
    const file = await asJpeg(chosen);
    if (!file) {
      clearSelfie();
      setScanError(w.unreadable);
      return;
    }
    setUploadedFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => {
      setUploadedPreview(ev.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleStartScan = async () => {
    if (!uploadedFile) return;

    setIsScanning(true);
    setScanError(null);
    try {
      const response = await uploadSelfieForRecognition(inviteCode.trim(), uploadedFile, {
        buyerId: buyerId || undefined,
        refid: purchaseRefid || undefined,
        eventId: scopeEventId || undefined,
      });
      if (response.success && response.data) {
        const rawData = response.data as unknown as Record<string, unknown>;
        const photos: MatchedPhoto[] = rawData?.data
          ? (rawData.data as MatchedPhoto[])
          : Array.isArray(response.data)
            ? (response.data as unknown as MatchedPhoto[])
            : [];

        {
          const mapped: PhotoItem[] = photos.map((p: MatchedPhoto) => ({
            id: p.id,
            url: p.thumbnailUrl || p.url || '',
            fullUrl: p.url || p.previewUrl || p.thumbnailUrl || '',
            alt: p.alt || p.eventTitle || 'Event photo',
            price: p.pricePerImage,
            albumId: p.albumId,
            albumType: p.albumType,
            currencyAbbreviation: p.currencyAbbreviation,
            currencyId: p.currencyId,
            isPurchased: p.isPurchased,
            eventTitle: p.eventTitle,
            signed: p.signed,
            width: p.width,
            height: p.height,
          }));
          // One event after another, in the order they were found, so the sheet and the viewer agree.
          const events = [...new Set(mapped.map((p) => p.eventTitle || ''))];
          mapped.sort((a, b) => events.indexOf(a.eventTitle || '') - events.indexOf(b.eventTitle || ''));
          setDisplayedPhotos(mapped);
          setIsFiltered(true);
          setIsCodeSubmitted(true);
          setSelectedPhotoIds(new Set());
          resetScanModal();
        }
      } else {
        const err = response.error || '';
        if (err.toLowerCase().includes('no face detected')) {
          setScanError('NO_FACE');
        } else {
          // What the site's own passage to the server says is for us, not for a visitor.
          setScanError(/origin not allowed|proxy|upstream/i.test(err) ? w.scanFailed : err || w.noMatch);
        }
      }
    } catch {
      setScanError(w.scanFailed);
    } finally {
      setIsScanning(false);
    }
  };

  const handleShowAll = () => {
    setDisplayedPhotos(allPhotos);
    setIsFiltered(false);
  };

  const cameraAsk = useRef(0);
  const stopCamera = () => {
    cameraAsk.current++;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  /** Back to an empty mirror. */
  const clearSelfie = () => {
    setUploadedFile(null);
    setUploadedPreview(null);
    setScanError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const resetScanModal = () => {
    stopCamera();
    setIsScanModalOpen(false);
    setUploadedFile(null);
    setUploadedPreview(null);
    setScanError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // After an archived album was unlocked, load it again from its link (code only, never an email).
  const reopenWithCode = () => {
    const code = inviteCode.trim();
    if (!code) return;
    window.location.assign(`${window.location.pathname}?code=${encodeURIComponent(code)}`);
  };

  // Free album handlers
  const handleFreeAlbumRequestAccess = async () => {
    if (!freeAlbumEmail.trim() || !inviteCode.trim()) return;
    setFreeAlbumLoading(true);
    setFreeAlbumError('');
    try {
      const response = await requestFreeAlbumAccess(inviteCode.trim(), freeAlbumEmail.trim());
      if (response.success) {
        const out = sentFromResponse(response, '');
        // Measured on the server clock; an older backend sends no timers, so fall back to its 3 minute gap.
        setFreeResendAt('sent' in out ? localDeadline(out.sent.resendAvailableAt, out.sent.serverTime, Date.now()) : Date.now() + 180_000);
        setFreeAlbumFlow('otp');
      } else {
        const refusal = refusalFrom({ ...((response.data ?? {}) as object), message: ((response.data ?? {}) as { message?: string }).message || response.error }, '');
        if (refusal.errorCode !== 'UNKNOWN') {
          // A limit on asking for codes: the server's words, and Resend held for its wait.
          if (refusal.retryAfterSeconds) setFreeResendAt(Date.now() + refusal.retryAfterSeconds * 1000);
          setFreeAlbumError(refusal.message);
          return;
        }
        const err = response.error || '';
        if (err.toLowerCase().includes('not authorized') || (err.toLowerCase().includes('email') && err.toLowerCase().includes('match'))) {
          setFreeAlbumError(w.notInvited);
        } else {
          setFreeAlbumError(err || w.requestFailed);
        }
      }
    } catch {
      setFreeAlbumError(w.offline);
    } finally {
      setFreeAlbumLoading(false);
    }
  };

  const handleFreeAlbumVerify = async (typed?: string) => {
    const otpCode = (typed ?? freeAlbumOtp).trim();
    if (!otpCode || freeSubmitting.current || freeLockSeconds > 0) return;
    freeSubmitting.current = true;
    setFreeAlbumLoading(true);
    setFreeAlbumError('');
    setFreeAttemptsLeft(null);
    try {
      const response = await verifyFreeAlbumAccess(inviteCode.trim(), freeAlbumEmail.trim(), otpCode);
      if (response.success && response.data) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const d = response.data as any;
        const albumId = d.albumId || freeAlbumId;
        setFreeAlbumId(albumId);
        if (d.title) setFreeAlbumTitle(d.title);
        if (d.photographerName) setFreeAlbumPhotographer(d.photographerName);
        if (d.expiresAt) setFreeAlbumExpiresAt(d.expiresAt);
        applyFreeAlbumPricing(d);
        if (d.photos?.length) {
          // Photos included in verify response - render directly
          setFreeAlbumPhotos(d.photos);
          setFreeAlbumFlow('verified');
          // Verify response sometimes omits cap/price fields the photographer
          // configured at album-create time. Re-fetch to make sure we enforce
          // the right cap when the user clicks download.
          if (d.maxFreeDownloads == null && d.pricePerExtraImage == null) {
            getFreeAlbum(albumId).then(extra => {
              if (extra.success && extra.data) applyFreeAlbumPricing(extra.data);
            }).catch(() => {});
          }
        } else {
          // Fallback: fetch photos separately
          const albumRes = await getFreeAlbum(albumId);
          if (albumRes.success && albumRes.data) {
            setFreeAlbumPhotos(albumRes.data.photos || []);
            if (albumRes.data.title) setFreeAlbumTitle(albumRes.data.title);
            if (albumRes.data.photographerName) setFreeAlbumPhotographer(albumRes.data.photographerName);
            if (albumRes.data.expiresAt) setFreeAlbumExpiresAt(albumRes.data.expiresAt);
            applyFreeAlbumPricing(albumRes.data);
            setFreeAlbumFlow('verified');
          } else {
            setFreeAlbumError(albumRes.error || w.loadFailed);
          }
        }
      } else {
        const refusal = refusalFrom({ ...((response.data ?? {}) as object), message: ((response.data ?? {}) as { message?: string }).message || response.error }, '');
        if (refusal.errorCode !== 'UNKNOWN') {
          // Wrong, expired or locked: the server's attempts left and wait come with the answer.
          setFreeAlbumOtp('');
          setFreeShake((k) => k + 1);
          if (refusal.errorCode === 'LOCKED' && refusal.retryAfterSeconds) setFreeLockedUntil(Date.now() + refusal.retryAfterSeconds * 1000);
          setFreeAttemptsLeft(refusal.attemptsLeft ?? null);
          setFreeAlbumError(refusal.message);
          return;
        }
        const err = response.error || '';
        if (err.toLowerCase().includes('invalid') && err.toLowerCase().includes('otp')) {
          setFreeAlbumError(w.wrongCode);
        } else if (err.toLowerCase().includes('expired')) {
          setFreeAlbumError(w.oldCode);
        } else {
          setFreeAlbumError(err || w.wrongCode);
        }
      }
    } catch {
      setFreeAlbumError(w.offline);
    } finally {
      freeSubmitting.current = false;
      setFreeAlbumLoading(false);
    }
  };

  const handleFreeAlbumResendOtp = async () => {
    if (freeResendSeconds > 0 || freeLockSeconds > 0) return;
    setFreeAlbumOtp('');
    setFreeAlbumError('');
    await handleFreeAlbumRequestAccess();
  };

  const maskEmail = (email: string) => {
    const [local, domain] = email.split('@');
    if (!domain) return email;
    return `${local[0]}${'*'.repeat(Math.max(local.length - 1, 2))}@${domain}`;
  };

  const handleFreePhotoDownload = async (photo: FreeAlbumPhoto) => {
    // Free-album photos are served directly from the backend's /uploads/
    // static path - photo.url is already the clean full-res JPEG, no
    // separate "/original" endpoint exists. Hitting that path returned a
    // 404 JSON which then got saved as photo-<id>.jpg and refused to open.
    await triggerPhotoDownload(photo.url, `photo-${photo.id}.jpg`);
  };

  /**
   * Pull cap / price / currency out of either a verify response or a
   * getFreeAlbum response into the shared free-album state. Tolerant of
   * field-shape drift (camelCase + snake_case + nested `pricing`).
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const applyFreeAlbumPricing = (raw: any) => {
    if (!raw || typeof raw !== 'object') return;
    const maxRaw = raw.maxFreeDownloads ?? raw.max_free_downloads ?? raw.maxFreeImages ?? null;
    if (maxRaw !== null && maxRaw !== undefined) {
      const n = Number(maxRaw);
      if (Number.isFinite(n) && n >= 0) setFreeAlbumMax(n);
    }
    const priceRaw = raw.pricePerExtraImage ?? raw.price_per_extra_image
      ?? raw.pricing?.pricePerExtraImage ?? null;
    if (priceRaw !== null && priceRaw !== undefined) {
      const n = Number(priceRaw);
      if (Number.isFinite(n) && n >= 0) setFreeAlbumPricePerExtra(n);
    }
    const curId = raw.currencyId ?? raw.currency_id ?? raw.pricing?.currencyId;
    if (curId) setFreeAlbumCurrencyId(String(curId));
    const curAbbr = raw.currencyAbbreviation ?? raw.currency_abbreviation
      ?? raw.pricing?.currencyAbbreviation ?? raw.currencySymbol ?? raw.currency_symbol;
    if (curAbbr) setFreeAlbumCurrencyAbbr(String(curAbbr));
    // Returning-viewer OWNED set from the backend (cumulative free downloads
    // + completed purchases by this email). Union with whatever we already
    // have so a re-fetch never shrinks the set.
    const acquiredRaw = raw.alreadyAcquiredPhotoIds ?? raw.acquiredPhotoIds
      ?? raw.already_acquired_photo_ids ?? raw.ownedPhotoIds;
    if (Array.isArray(acquiredRaw)) {
      setFreeAcquiredIds(prev => {
        const next = new Set(prev);
        for (const id of acquiredRaw) {
          if (typeof id === 'string' && id) next.add(id);
        }
        return next;
      });
    }
  };

  /**
   * Memoised partition of the current selection into:
   *   - owned: photos already acquired (free-download log OR purchased)
   *   - newPicks: selected photos NOT yet acquired (these count toward cap)
   * The pay-for-extras flow only ever charges for OVERFLOW within newPicks.
   */
  const getCappedSelectionInfo = () => {
    const owned: string[] = [];
    const newPicks: string[] = [];
    for (const id of selectedFreePhotoIds) {
      if (freeAcquiredIds.has(id)) owned.push(id); else newPicks.push(id);
    }
    const cap = freeAlbumMax ?? Infinity;
    const freeQuotaUsedNew = Number.isFinite(cap) ? Math.min(newPicks.length, cap as number) : newPicks.length;
    const overflow = Number.isFinite(cap) ? Math.max(0, newPicks.length - (cap as number)) : 0;
    return {
      owned, newPicks, cap, freeQuotaUsedNew, overflow,
      total: owned.length + newPicks.length,
    };
  };

  /**
   * Ship every currently-selected photo to the user's disk, then tell the
   * backend so the OWNED set persists across visits.
   *
   * No one-time consumption / link expiry. the access link stays active.
   * The cap is enforced before this fires (in handleFreeCappedDownload or
   * via the XentriPayModal onSuccess branch in handlePurchaseSuccess) so
   * by the time we land here, every selected photo is either OWNED
   * already, in the free quota, or has just been paid for.
   */
  const downloadFreeSelected = async () => {
    if (!freeAlbumId) return;
    const chosen = freeAlbumPhotos.filter(p => selectedFreePhotoIds.has(p.id));
    if (chosen.length === 0) return;
    // Stagger so the browser doesn't collapse parallel save dialogs.
    for (let i = 0; i < chosen.length; i++) {
      const photo = chosen[i];
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleFreePhotoDownload(photo);
      await new Promise(r => setTimeout(r, 350));
    }
    // Persist to backend (best-effort) so a return visit recognises these
    // photos as OWNED. Capped albums only; the backend no-ops anyway when
    // there's no grant row for non-capped albums.
    const ids = chosen.map(p => p.id);
    if (!freeAlbumPublic) {
      try { await logFreeAlbumDownload(freeAlbumId, ids); } catch { /* best effort */ }
    }
    // Optimistically grow the local OWNED set so the next click already
    // treats these as acquired (won't count against cap).
    setFreeAcquiredIds(prev => {
      const next = new Set(prev);
      for (const id of ids) next.add(id);
      return next;
    });
    setFreeStatusMsg(w.freeDownloading(chosen.length));
  };

  /**
   * The main cart action.
   *
   *   • Pure free-quota selection (no overflow) → just download & log.
   *   • Overflow on a capped+priced album → open the in-page XentriPayModal
   *     for the EXTRAS only (free quota + OWNED never re-paid). The modal's
   *     onSuccess routes back through handlePurchaseSuccess which detects
   *     the free-album flag (freeExtrasInFlight) and ships the photos via
   *     the direct-URL free-album path.
   *   • Overflow on a cap-only album (no extra price) → polite refusal.
   *
   * Hard invariants:
   *   • Never downloads photos the user didn't pay for and aren't OWNED
   *     or in free quota.
   *   • The first time the user's selection crosses the cap with at least
   *     one paid extra, the warning modal fires once and we stop here,
   *     so the user has to confirm by clicking Purchase again to actually pay.
   */
  const handleFreeCappedDownload = async () => {
    if (!freeAlbumId || freeIsProcessing) return;
    const info = getCappedSelectionInfo();
    if (info.total === 0) { setFreeStatusMsg(w.pickOne); return; }
    const price = freeAlbumPricePerExtra || 0;

    if (info.overflow === 0) {
      setFreeIsProcessing(true);
      try { await downloadFreeSelected(); }
      finally { setFreeIsProcessing(false); }
      return;
    }

    if (!(price > 0) || !freeAlbumCurrencyId) {
      setFreeStatusMsg(w.atMost(info.cap as number));
      return;
    }

    // First-time crossing the cap → confirmation modal.
    if (!freeCapWarnShown) {
      setFreeCapWarnShown(true);
      setFreeCapWarnOpen(true);
      setFreeStatusMsg(w.extrasConfirm(info.overflow));
      return;
    }

    // Overflow → open the in-page XentriPayModal for the OVERFLOW ids only.
    // Owned + free quota are never charged. We DO NOT use window.open here
    //. popups opened after an `await` are blocked by modern browsers
    // because they're no longer considered part of the user-gesture chain.
    // The shared XentriPayModal handles gateway initiate + status polling
    // entirely inside the page so there's no popup to block.
    setFreeIsProcessing(true);
    setFreeStatusMsg(w.preparing);
    try {
      const ident = await identifyAlbumBuyer(freeAlbumId, {
        name: freeAlbumEmail,
        email: freeAlbumEmail,
        phone: '',
        deviceFingerprint: '',
      });
      const bId = ident.data?.buyerId;
      if (!ident.success || !bId) throw new Error(ident.error || w.notIdentified);
      setBuyerId(bId);
      setBuyerAlbumId(freeAlbumId);

      // Out of the NEW (non-owned) picks: first `cap` are free, the rest
      // are the paid overflow.
      const overflowIds = info.newPicks.slice(info.cap as number);
      const amount = Math.round(price * overflowIds.length);

      // Remember the full selection so handlePurchaseSuccess can ship
      // every chosen photo (free quota + overflow) through the
      // direct-URL free-album path after payment lands.
      setFreeExtrasInFlight({
        overflowIds,
        allSelectedIds: Array.from(selectedFreePhotoIds),
      });

      setPendingPurchase({
        albumId: freeAlbumId,
        photoIds: overflowIds,
        amount,
        currencyId: freeAlbumCurrencyId,
        currencyCode: freeAlbumCurrencyAbbr || '',
      });
      setPendingDonationAmount(0);
      setXentriModalOpen(true);
      setFreeStatusMsg(w.payExtras(`${freeAlbumCurrencyAbbr || ''} ${amount}`.trim(), overflowIds.length));
    } catch (e) {
      setFreeStatusMsg(e instanceof Error ? e.message : w.payNotStarted);
    } finally {
      setFreeIsProcessing(false);
    }
  };

  // handleFreeConfirmPaid + freePendingPay were the manual "I've paid"
  // fallback for the old window.open flow. Removed in favour of the
  // in-page XentriPayModal which handles status polling + onSuccess
  // directly (see handlePurchaseSuccess freeExtrasInFlight branch).

  const toggleFreePhotoSelected = (photoId: string) => {
    setSelectedFreePhotoIds(prev => {
      const next = new Set(prev);
      if (next.has(photoId)) next.delete(photoId); else next.add(photoId);
      return next;
    });
  };

  // Load live rateToUsd for every currency so multi-album totals can be
  // normalized to USD when a face-scan match spans photographers pricing
  // in different currencies.
  useEffect(() => {
    getCurrencyRates().then(res => {
      if (!res.success || !res.data) return;
      const map: Record<string, CurrencyRate> = {};
      for (const r of Object.values(res.data)) {
        if (r.id) map[r.id] = r;
        if (r.abbreviation) map[r.abbreviation.toUpperCase()] = r;
      }
      setCurrencyRates(map);
    }).catch(() => {});
  }, []);

  // When the window loses focus (user alt-tabs, opens Snipping Tool, switches
  // apps) or the tab becomes hidden, instantly blank every preview image on the
  // page. Restored on focus/visibility. This catches casual snipping-tool usage
  // because Snipping Tool steals focus from the browser before the user drags
  // the selection rectangle - by the time they do, the images are already black.
  //
  // Does NOT stop keyboard-shortcut-invoked captures or determined screen
  // recorders. The real defence remains the baked-in per-viewer watermark.
  const [isOccluded, setIsOccluded] = useState(false);
  useEffect(() => {
    const occlude = () => setIsOccluded(true);
    const reveal = () => setIsOccluded(false);
    const onVis = () => {
      if (document.hidden) occlude();
      else reveal();
    };
    window.addEventListener('blur', occlude);
    window.addEventListener('focus', reveal);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('blur', occlude);
      window.removeEventListener('focus', reveal);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // Viewer identifier used for dynamic per-viewer watermarks on preview images.
  // Recomputed when buyerId changes so paying customers get their buyer id
  // stamped instead of the anonymous fallback.
  const viewerId = React.useMemo(() => getViewerId(buyerId), [buyerId]);

  // ── Anti-save hardening ──
  // Every image on this page is a watermarked preview from the backend, so
  // "saving" them only yields a low-res stamped copy - but we still block the
  // casual save paths (context menu, drag, Ctrl+S/P, F12) to remove the
  // friction-free "right-click → save" experience and make it clear the images
  // are protected. This cannot stop determined screen-capture, and it isn't
  // meant to - the server-side watermark is the real defence.
  useEffect(() => {
    const blockContext = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('img, .photo-card, .photo-preview-modal')) {
        e.preventDefault();
      }
    };
    const blockDrag = (e: DragEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.tagName === 'IMG') {
        e.preventDefault();
      }
    };
    const blockKeys = (e: KeyboardEvent) => {
      const k = (e.key ?? '').toLowerCase();
      // Ctrl/Cmd + S  → Save page
      // Ctrl/Cmd + P  → Print
      // Ctrl/Cmd + Shift + S → Firefox "Take Screenshot"
      if ((e.ctrlKey || e.metaKey) && (k === 's' || k === 'p')) {
        e.preventDefault();
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && k === 's') {
        e.preventDefault();
      }
      // F12 / Ctrl+Shift+I / Ctrl+Shift+J - devtools shortcuts
      if (k === 'f12') e.preventDefault();
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (k === 'i' || k === 'j')) {
        e.preventDefault();
      }
    };
    document.addEventListener('contextmenu', blockContext);
    document.addEventListener('dragstart', blockDrag);
    document.addEventListener('keydown', blockKeys);
    return () => {
      document.removeEventListener('contextmenu', blockContext);
      document.removeEventListener('dragstart', blockDrag);
      document.removeEventListener('keydown', blockKeys);
    };
  }, []);

  const triggerPhotoDownload = async (url: string, filename: string) => {
    try {
      const res = await fetch(url);
      // If the server returned a non-OK status, OR a JSON/HTML body instead
      // of an image, don't save it as a .jpg - that's how we ended up with
      // a 403 JSON blob being written to disk with a .jpg extension.
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.startsWith('image/')) {
        window.open(url, '_blank');
        return;
      }
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(objectUrl);
    } catch {
      window.open(url, '_blank');
    }
  };

  // Download an already-purchased photo.
  //
  // Backend: GET /albums/{albumId}/photo/{photoId}/download verifies buyerId/refid
  // and responds with either a 302 redirect to the image bytes (on success) or
  // a 403 JSON error body (on denial). fetch() follows the redirect transparently
  // so a successful response's body IS the JPEG - we save it as a blob directly.
  const downloadPurchasedPhoto = async (
    albumId: string,
    photoId: string,
    token: { refid?: string; buyerId?: string }
  ) => {
    const url = apiUrl(API_ENDPOINTS.PAYMENTS.ALBUM_PHOTO_DOWNLOAD(albumId, photoId, token));
    // The XentriPay webhook that flips AlbumPurchase → COMPLETED can land a
    // moment after the client sees payment success. Retry 403s briefly so the
    // auto-download after purchase doesn't lose the race.
    const delays = [0, 1000, 2000, 3000];
    try {
      let res: Response | null = null;
      for (const delay of delays) {
        if (delay) await new Promise(r => setTimeout(r, delay));
        res = await fetch(url, { credentials: 'include' });
        if (res.ok) break;
        if (res.status !== 403) break;
      }
      if (!res || !res.ok) {
        let message = w.downloadRefused;
        try {
          const errJson = await res?.json();
          if (errJson?.message) message = errJson.message;
        } catch { /* non-JSON error body - keep generic message */ }
        throw new Error(message);
      }
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = `photo-${photoId}.jpg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(objectUrl);
    } catch (err) {
      console.error('Failed to download purchased photo:', err);
      setPurchaseNotice(err instanceof Error ? err.message : w.downloadFailed);
      setTimeout(() => setPurchaseNotice(null), 4000);
    }
  };

  const togglePhotoSelected = (photoId: string) => {
    setSelectedPhotoIds((prev) => {
      const next = new Set(prev);
      if (next.has(photoId)) next.delete(photoId); else next.add(photoId);
      return next;
    });
  };

  // Returns the first photo with the album fields populated. Used as a
  // fallback for currency display when callers don't need the per-album
  // breakdown (e.g. the buyer-details modal opens before grouping matters).
  const getPurchaseContext = (photos: PhotoItem[]): { albumId: string; currencyId: string; currencyCode: string } | null => {
    const first = photos.find(p => p.albumId && p.currencyId);
    if (!first || !first.albumId || !first.currencyId) return null;
    return {
      albumId: first.albumId,
      currencyId: first.currencyId,
      currencyCode: first.currencyAbbreviation || albumCurrencySymbol || 'RF',
    };
  };

  const proceedToPayment = (photos: PhotoItem[]) => {
    const payable = photos.filter(p => !p.isPurchased && p.albumId && p.currencyId);
    if (payable.length === 0) {
      setPurchaseNotice(w.alreadyYours);
      setTimeout(() => setPurchaseNotice(null), 3000);
      return;
    }

    // Group payable photos by albumId. A face-scan can match photos across
    // multiple paid albums (different photographers) - each album becomes
    // its own AlbumPurchase row server-side so revenue routes to the right
    // photographer at that gallery's price.
    const groups = new Map<string, { albumId: string; photoIds: string[]; amount: number; currencyId: string }>();
    const photoAlbumMap: Record<string, string> = {};
    for (const p of payable) {
      const albumId = p.albumId!;
      const slot = groups.get(albumId) ?? { albumId, photoIds: [], amount: 0, currencyId: p.currencyId! };
      slot.photoIds.push(p.id);
      slot.amount += p.price ?? 0;
      groups.set(albumId, slot);
      photoAlbumMap[p.id] = albumId;
    }
    const items = Array.from(groups.values());
    const firstItemPhoto = payable.find(p => p.albumId === items[0].albumId)!;
    const firstCurrencyCode = firstItemPhoto.currencyAbbreviation || albumCurrencySymbol || 'RF';

    // If slices span multiple currencies, summing native amounts is
    // meaningless ("8000 RF" when 5000 was UGX and 3000 was RWF). Convert
    // each slice to USD via rateToUsd ("1 USD = X local") and display the
    // USD total. Backend still receives native per-slice amounts in items[]
    // and converts each to RWF server-side for the gateway.
    const slicesSpanCurrencies = new Set(items.map(i => i.currencyId)).size > 1;
    let displayAmount: number;
    let displayCurrencyCode: string;
    let displayCurrencyId: string;

    if (slicesSpanCurrencies) {
      const sliceUsd = (item: { amount: number; currencyId: string }, abbr: string | undefined) => {
        const rate = currencyRates[item.currencyId] || (abbr ? currencyRates[abbr.toUpperCase()] : undefined);
        if (rate?.rateToUsd && rate.rateToUsd > 0) return item.amount / rate.rateToUsd;
        return null;
      };
      let usdSum = 0;
      let allConverted = true;
      for (const it of items) {
        const itAbbr = payable.find(p => p.albumId === it.albumId)?.currencyAbbreviation;
        const usd = sliceUsd(it, itAbbr);
        if (usd === null) { allConverted = false; break; }
        usdSum += usd;
      }
      if (allConverted) {
        displayAmount = Math.round(usdSum * 100) / 100;
        displayCurrencyCode = 'USD';
        // Use the first slice's currencyId so XentriPayModal still has a
        // valid id to pass through; the actual gateway charge is computed
        // per-slice on the backend regardless.
        displayCurrencyId = items[0].currencyId;
      } else {
        // Rates not yet loaded or one currency lacks a rate - fall back to
        // the native sum so the user still sees *some* total. Backend math
        // is unaffected.
        displayAmount = items.reduce((s, i) => s + i.amount, 0);
        displayCurrencyCode = firstCurrencyCode;
        displayCurrencyId = items[0].currencyId;
      }
    } else {
      displayAmount = items.reduce((s, i) => s + i.amount, 0);
      displayCurrencyCode = firstCurrencyCode;
      displayCurrencyId = items[0].currencyId;
    }

    setPendingPurchase({
      // For multi-album buys, the top-level albumId is just the first slice's
      // album - used for currency display only. The per-photo download loop
      // looks up the correct album via photoAlbumMap, and the gateway
      // initiate API uses the items[] breakdown.
      albumId: items[0].albumId,
      photoIds: items.flatMap(i => i.photoIds),
      amount: displayAmount,
      currencyId: displayCurrencyId,
      currencyCode: displayCurrencyCode,
      multiAlbumItems: items.length > 1 ? items : undefined,
      photoAlbumMap,
    });
    setPendingDonationAmount(0);
    setXentriModalOpen(true);
  };

  const openPurchaseModal = (photos: PhotoItem[]) => {
    const ctx = getPurchaseContext(photos);
    if (!ctx) {
      setPurchaseNotice(w.noAlbum);
      setTimeout(() => setPurchaseNotice(null), 4000);
      return;
    }
    // If we don't yet have a buyerId for this album, collect buyer details first
    // (unless the details were already given and the backend asked for email
    // verification: then this is a guest checkout and we go straight to pay).
    if ((!buyerId || buyerAlbumId !== ctx.albumId) && guestCheckoutAlbumId !== ctx.albumId) {
      pendingBuyRef.current = photos;
      setDetailsError(null);
      setDetailsOpen(true);
      return;
    }
    proceedToPayment(photos);
  };

  const handleBulkBuy = () => {
    const chosen = displayedPhotos.filter(p => selectedPhotoIds.has(p.id) && (p.price ?? 0) > 0 && !p.isPurchased);
    if (chosen.length === 0) return;
    openPurchaseModal(chosen);
  };

  /**
   * Bulk-download every selected photo that's either already purchased OR
   * free (no price). Paid-unpurchased photos in the selection are skipped
   * here - they're handled by handleBulkBuy via a separate button in the
   * action bar. This routes each photo through the SAME handleDownloadClick
   * used by the per-card download button, so the backend selection logic
   * (purchased-via-backend vs free-direct-URL) stays untouched; we're just
   * looping the existing single-photo entrypoint.
   */
  const handleBulkDownload = async () => {
    const chosen = displayedPhotos.filter(p => selectedPhotoIds.has(p.id) && (!!p.isPurchased || (p.price ?? 0) === 0));
    if (chosen.length === 0) return;
    for (const photo of chosen) {
      handleDownloadClick(photo);
      await new Promise(r => setTimeout(r, 150));
    }
  };

  const handleSingleBuy = (photo: PhotoItem) => {
    openPurchaseModal([photo]);
  };

  const handlePurchaseSuccess = async (refid: string) => {
    if (!pendingPurchase) return;
    setPurchaseRefid(refid);
    setPurchaseNotice(w.recording);

    // ── Free-album extras short-circuit ──
    // When this modal was opened by the free-album cap+pay flow (not the
    // standard paid-album path), shift to the direct-URL download path
    // used by every other free-album action. The paid-album branch below
    // calls downloadPurchasedPhoto which goes through the protected
    // backend download endpoint. that's wrong for free-album photos
    // whose URLs are already the original-quality JPEGs.
    if (freeExtrasInFlight) {
      const allSelected = freeExtrasInFlight.allSelectedIds;
      const overflowIds = freeExtrasInFlight.overflowIds;
      setXentriModalOpen(false);
      setPendingPurchase(null);
      setPendingDonationAmount(0);
      setFreeExtrasInFlight(null);
      // Optimistically mark every just-paid photo as OWNED so a refresh
      // wouldn't re-charge for them.
      setFreeAcquiredIds(prev => {
        const next = new Set(prev);
        for (const id of allSelected) next.add(id);
        return next;
      });
      // Ship every selected photo via the existing free-album download
      // routine + log to backend so OWNED persists across visits.
      await downloadFreeSelected();
      setPurchaseNotice(w.extrasDone(overflowIds.length));
      setTimeout(() => setPurchaseNotice(null), 5000);
      return;
    }

    // record-album-purchase has to win before the downloads can succeed:
    // it's what flips each AlbumPurchase row to COMPLETED, links the buyer,
    // and emits the unlock code. The backend confirms the payment via
    // XentriPay inline, and XentriPay's webhook + status endpoint can lag
    // a few seconds behind the user's "I just paid" callback - so we
    // retry with a short backoff before giving up. Without this retry,
    // a fast-clicking buyer hits a race where record-album-purchase 400s
    // ("Purchase not found" / "Payment not successful"), the buyer→photo
    // link never lands, and every subsequent /download call 403s.
    let unlockCodeFromServer: string | null = null;
    let recordOk = false;
    let recordError: string | null = null;
    // Polling window extended to ~120s. Most attempts are cheap (the backend
    // serves them from its status cache + AlbumPurchase row read once the
    // XentriPay webhook lands), so the long tail is fine. Every 5s polls keep
    // bandwidth low while still snapping to SUCCESS quickly.
    const delaysMs = [0, 3000, 5000, 5000, 5000, 10000, 10000, 15000, 15000, 20000, 20000, 20000];
    for (let i = 0; i < delaysMs.length; i++) {
      if (delaysMs[i] > 0) {
        setPurchaseNotice(w.waiting);
        // eslint-disable-next-line no-await-in-loop
        await new Promise(r => setTimeout(r, delaysMs[i]));
      }
      // eslint-disable-next-line no-await-in-loop
      const recordRes = await recordAlbumPurchase(refid, buyerId || undefined);
      if (recordRes.success) {
        recordOk = true;
        if (recordRes.data?.unlockCode) unlockCodeFromServer = recordRes.data.unlockCode;
        break;
      }
      recordError = recordRes.error || null;
      // If the backend definitively says it can't find the refid AND the
      // gateway already reported success once, keep retrying - the
      // initiate-purchase webhook may still be in flight. Permanent
      // errors (anything else) bail early.
      const transient = (recordError || '').toLowerCase();
      const looksTransient = transient.includes('not successful')
        || transient.includes('not found')
        || transient.includes('pending')
        || transient.includes('processing');
      if (!looksTransient) break;
    }

    if (!recordOk) {
      // Surface the real reason so the buyer knows what happened - silent
      // failure here previously left them staring at a frozen "Buy" button
      // with .jpg downloads that 403'd.
      setPurchaseNotice(recordError
        ? w.notFinal(recordError)
        : w.notFinal(''));
      setTimeout(() => setPurchaseNotice(null), 9000);
      return;
    }

    // Mark photos as purchased in local state
    const boughtIds = new Set(pendingPurchase.photoIds);
    setDisplayedPhotos(prev => prev.map(p => boughtIds.has(p.id) ? { ...p, isPurchased: true } : p));
    setAllPhotos(prev => prev.map(p => boughtIds.has(p.id) ? { ...p, isPurchased: true } : p));
    setSelectedPhotoIds(new Set());

    // Trigger downloads - prefer persistent buyerId over per-transaction refid.
    // For multi-album purchases, each photo belongs to a different gallery,
    // so look up the right albumId per photoId. Single-album buys have all
    // photos under pendingPurchase.albumId; the map is still safe to consult.
    setPurchaseNotice(w.downloadingAll);
    for (const photoId of pendingPurchase.photoIds) {
      const albumIdForPhoto = pendingPurchase.photoAlbumMap?.[photoId] || pendingPurchase.albumId;
      // eslint-disable-next-line no-await-in-loop
      await downloadPurchasedPhoto(albumIdForPhoto, photoId, { refid, buyerId: buyerId || undefined });
    }

    // Surface the unlock code so the buyer can save it before leaving. The
    // same code is also in the receipt email - this just makes it visible
    // immediately for users who don't check email right away.
    if (unlockCodeFromServer) {
      setRecentUnlockCode(unlockCodeFromServer);
      setPurchaseNotice(w.doneWithCode(unlockCodeFromServer));
    } else {
      setPurchaseNotice(w.done);
    }
    setXentriModalOpen(false);
    setPendingPurchase(null);
    // Keep the unlock-code message visible longer than a generic success.
    setTimeout(() => setPurchaseNotice(null), unlockCodeFromServer ? 12000 : 3000);
  };

  const handleAlreadyPurchased = (alreadyIds: string[]) => {
    const alreadySet = new Set(alreadyIds);
    // Update local state to reflect ownership
    setDisplayedPhotos(prev => prev.map(p => alreadySet.has(p.id) ? { ...p, isPurchased: true } : p));
    setAllPhotos(prev => prev.map(p => alreadySet.has(p.id) ? { ...p, isPurchased: true } : p));

    if (!pendingPurchase) {
      setXentriModalOpen(false);
      return;
    }
    const remaining = pendingPurchase.photoIds.filter(id => !alreadySet.has(id));
    setXentriModalOpen(false);

    if (remaining.length === 0) {
      // All selected photos were already owned - just download them
      setPurchaseNotice(w.yoursDownloading);
      (async () => {
        for (const photoId of alreadyIds) {
          const albumIdForPhoto = pendingPurchase.photoAlbumMap?.[photoId] || pendingPurchase.albumId;
          // eslint-disable-next-line no-await-in-loop
          await downloadPurchasedPhoto(albumIdForPhoto, photoId, { buyerId: buyerId || undefined });
        }
        setPendingPurchase(null);
        setTimeout(() => setPurchaseNotice(null), 3000);
      })();
      return;
    }

    // Retry initiate with only the remaining photoIds
    setPurchaseNotice(w.someYours(alreadyIds.length, remaining.length));
    const remainingPhotos = displayedPhotos.filter(p => remaining.includes(p.id));
    const amount = remainingPhotos.reduce((s, p) => s + (p.price ?? 0), 0);
    setPendingPurchase({
      ...pendingPurchase,
      photoIds: remaining,
      amount,
    });
    setTimeout(() => { setXentriModalOpen(true); setPurchaseNotice(null); }, 600);
  };

  const handleDetailsSubmit = async () => {
    setDetailsError(null);
    const name = detailsName.trim();
    const email = detailsEmail.trim();
    if (!name) { setDetailsError(w.nameMissing); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setDetailsError(w.emailWrong); return; }

    const photos = pendingBuyRef.current || [];
    const ctx = getPurchaseContext(photos);
    if (!ctx) { setDetailsError(w.noAlbum); return; }

    setDetailsLoading(true);
    try {
      const fp = await getDeviceId();
      const res = await identifyAlbumBuyer(ctx.albumId, { name, email, deviceFingerprint: fp });
      if (!res.success || !res.data) {
        throw new Error(res.error || w.detailsFailed);
      }
      const { buyerId: newBuyerId, purchasedPhotoIds, status } = res.data;
      if (status === 'VERIFY_EMAIL' || !newBuyerId) {
        // This email bought here before on another device. The backend sent its
        // unlock codes to that inbox; this visit pays as a guest, and the new
        // photos download through this purchase's own reference.
        try { localStorage.setItem('album_buyer_details', JSON.stringify({ name, email })); } catch {}
        setGuestCheckoutAlbumId(ctx.albumId);
        setDetailsOpen(false);
        setDetailsLoading(false);
        setPurchaseNotice(w.boughtBefore);
        setTimeout(() => setPurchaseNotice(null), 8000);
        proceedToPayment(photos);
        pendingBuyRef.current = null;
        return;
      }
      setBuyerId(newBuyerId);
      setBuyerAlbumId(ctx.albumId);

      // Persist
      try {
        localStorage.setItem(`album_buyer_id:${ctx.albumId}`, newBuyerId);
        localStorage.setItem('album_buyer_details', JSON.stringify({ name, email }));
        const urlObj = new URL(window.location.href);
        urlObj.searchParams.set('buyerId', newBuyerId);
        urlObj.searchParams.set('albumId', ctx.albumId);
        window.history.replaceState(null, '', urlObj.toString());
      } catch {}

      // Mark any previously-purchased photos in local state
      if (purchasedPhotoIds?.length) {
        const owned = new Set(purchasedPhotoIds);
        setDisplayedPhotos(prev => prev.map(p => owned.has(p.id) ? { ...p, isPurchased: true } : p));
        setAllPhotos(prev => prev.map(p => owned.has(p.id) ? { ...p, isPurchased: true } : p));
      }

      setDetailsOpen(false);
      setDetailsLoading(false);

      // Resume the buy flow - filter out photos the buyer already owns
      const owned = new Set(purchasedPhotoIds || []);
      const freshPhotos = photos.map(p => owned.has(p.id) ? { ...p, isPurchased: true } : p);
      const toPay = freshPhotos.filter(p => !p.isPurchased);
      if (toPay.length === 0) {
        setPurchaseNotice(w.yoursDownloading);
        (async () => {
          for (const photo of freshPhotos) {
            // eslint-disable-next-line no-await-in-loop
            await downloadPurchasedPhoto(ctx.albumId, photo.id, { buyerId: newBuyerId });
          }
          setTimeout(() => setPurchaseNotice(null), 3000);
        })();
      } else {
        proceedToPayment(toPay);
      }
      pendingBuyRef.current = null;
    } catch (err) {
      setDetailsError(err instanceof Error ? err.message : w.detailsFailed);
      setDetailsLoading(false);
    }
  };

  // Returning-buyer unlock: redeem an unlock code (per-purchase) or email
  // (per-buyer) to mark previously purchased photos as owned and download them.
  const handleUnlockSubmit = async () => {
    setUnlockError(null);

    // Need an album in scope - pulled from any photo on the page (single-album
    // assumption matches the rest of this page).
    const albumId =
      displayedPhotos.find(p => p.albumId)?.albumId ||
      allPhotos.find(p => p.albumId)?.albumId;
    if (!albumId) {
      setUnlockError(w.albumFirst);
      return;
    }

    if (unlockMode === 'code') {
      const code = unlockCodeInput.trim().toUpperCase();
      if (!code) { setUnlockError(w.enterUnlock); return; }
      setUnlockLoading(true);
      try {
        const res = await unlockAlbumPhotos(albumId, { unlockCode: code });
        if (!res.success || !res.data) throw new Error(res.error || w.unlockFailed);
        const { buyerId: bId, purchasedPhotoIds, refid } = res.data;
        if (bId) {
          setBuyerId(bId);
          setBuyerAlbumId(albumId);
          try { localStorage.setItem(`album_buyer_id:${albumId}`, bId); } catch {}
        }
        if (refid) setPurchaseRefid(refid);

        const owned = new Set(purchasedPhotoIds || []);
        setDisplayedPhotos(prev => prev.map(p => owned.has(p.id) ? { ...p, isPurchased: true } : p));
        setAllPhotos(prev => prev.map(p => owned.has(p.id) ? { ...p, isPurchased: true } : p));

        setUnlockOpen(false);
        setUnlockCodeInput('');
        setUnlockLoading(false);

        // Auto-download the unlocked photos
        setPurchaseNotice(w.unlocked(owned.size));
        for (const photoId of purchasedPhotoIds || []) {
          // eslint-disable-next-line no-await-in-loop
          await downloadPurchasedPhoto(albumId, photoId, {
            buyerId: bId || undefined,
            refid: refid || undefined,
          });
        }
        setTimeout(() => setPurchaseNotice(null), 3500);
      } catch (err) {
        setUnlockError(err instanceof Error ? err.message : w.unlockFailed);
        setUnlockLoading(false);
      }
      return;
    }

    // Email mode
    const email = unlockEmailInput.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setUnlockError(w.emailWrong);
      return;
    }
    setUnlockLoading(true);
    try {
      const res = await unlockAlbumPhotos(albumId, { email });
      if (!res.success || !res.data) throw new Error(res.error || w.noPurchases);
      if (res.data.emailSent || !res.data.buyerId) {
        // The email door delivers to the inbox (it no longer unlocks on the
        // spot for whoever types an address). Same answer either way.
        setUnlockOpen(false);
        setUnlockEmailInput('');
        setUnlockLoading(false);
        setPurchaseNotice(w.codesSent);
        setTimeout(() => setPurchaseNotice(null), 8000);
        return;
      }
      const { buyerId: bId, purchasedPhotoIds } = res.data;
      if (bId) {
        setBuyerId(bId);
        setBuyerAlbumId(albumId);
        try { localStorage.setItem(`album_buyer_id:${albumId}`, bId); } catch {}
      }

      const owned = new Set(purchasedPhotoIds || []);
      setDisplayedPhotos(prev => prev.map(p => owned.has(p.id) ? { ...p, isPurchased: true } : p));
      setAllPhotos(prev => prev.map(p => owned.has(p.id) ? { ...p, isPurchased: true } : p));

      setUnlockOpen(false);
      setUnlockEmailInput('');
      setUnlockLoading(false);

      setPurchaseNotice(w.unlocked(owned.size));
      for (const photoId of purchasedPhotoIds || []) {
        // eslint-disable-next-line no-await-in-loop
        await downloadPurchasedPhoto(albumId, photoId, { buyerId: bId || undefined });
      }
      setTimeout(() => setPurchaseNotice(null), 3500);
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : w.unlockEmailFailed);
      setUnlockLoading(false);
    }
  };

  const handleDownloadClick = (photo: PhotoItem) => {
    // Already purchased → download via backend (buyerId persistent, refid fallback)
    if (photo.isPurchased && photo.albumId && (buyerId || purchaseRefid)) {
      downloadPurchasedPhoto(photo.albumId, photo.id, { buyerId: buyerId || undefined, refid: purchaseRefid || undefined });
      return;
    }
    // Paid photo with album info → new XentriPayModal album purchase flow
    if ((photo.price ?? 0) > 0 && photo.albumId && photo.currencyId) {
      handleSingleBuy(photo);
      return;
    }
    // Legacy paid photo (invite-code album without albumId/currencyId). The old inline "Pay & download" modal called an
    // endpoint the server now refuses for everyone, so it could only fail after the buyer had picked a payment method.
    // Say so up front and point to the album code instead.
    if ((photo.price ?? 0) > 0) {
      setPurchaseNotice(w.needsAlbumCode);
      setTimeout(() => setPurchaseNotice(null), 6000);
      return;
    }
    // Free photo → photo.url is already the direct backend image URL
    // (/uploads/event_media/... or /uploads/gallery_images/...). No
    // separate /api/photos/{id}/original endpoint exists.
    if (!photo.url) return;
    triggerPhotoDownload(photo.url, `photo-${photo.id}.jpg`);
  };

  const startCamera = async () => {
    setCameraRefused(false);
    setScanError(null);
    const ask = ++cameraAsk.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      });
      // Cancelled, closed or left while the browser was still asking: the camera must not stay on behind the page.
      if (ask !== cameraAsk.current) { stream.getTracks().forEach((t) => t.stop()); return; }
      streamRef.current = stream;
      setIsCameraActive(true);
    } catch {
      if (ask !== cameraAsk.current) return;
      // No camera, or not allowed: said on the page, with choosing a photo as the way on.
      setIsCameraActive(false);
      setCameraRefused(true);
    }
  };

  // The film of the camera goes into whichever mirror is on the page, once it is there.
  useEffect(() => {
    if (isCameraActive && videoRef.current && streamRef.current) videoRef.current.srcObject = streamRef.current;
  }, [isCameraActive, isScanModalOpen]);
  // Leaving the page turns the camera off.
  useEffect(() => () => { cameraAsk.current++; streamRef.current?.getTracks().forEach((t) => t.stop()); }, []);

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], 'selfie.jpg', { type: 'image/jpeg' });
      setUploadedFile(file);
      setUploadedPreview(canvas.toDataURL('image/jpeg'));
      stopCamera();
    }, 'image/jpeg', 0.9);
  };

  // ─── Photo-first grid: natural aspect ratios + blur-up ────────────
  // The grid used to force every photo into a 4:3 crop. Ratios are captured
  // per image as it loads so the masonry columns can respect portrait and
  // panorama shots, and each image fades in over a shimmer placeholder.
  const [photoRatios, setPhotoRatios] = useState<Record<string, number>>({});
  const [loadedPhotoIds, setLoadedPhotoIds] = useState<Set<string>>(new Set());
  const markPhotoLoaded = (id: string, el: HTMLImageElement | null) => {
    if (!el || !el.complete || el.naturalWidth === 0) return;
    setPhotoRatios(prev => (prev[id] ? prev : { ...prev, [id]: el.naturalWidth / el.naturalHeight }));
    setLoadedPhotoIds(prev => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  // ─── Lightbox navigation ──────────────────────────────────────────
  // The viewer used to be open-one, close, open-the-next. Browse the whole
  // set instead: prev/next arrows, arrow keys, swipe, and a position counter.
  // Navigation walks whichever list the open photo belongs to (the free-album
  // strip or the main gallery).
  const lightboxList: PhotoItem[] = selectedPhoto && freeAlbumPhotos.some(p => p.id === selectedPhoto.id)
    ? (freeAlbumPhotos as unknown as PhotoItem[])
    : displayedPhotos;
  const lightboxIndex = selectedPhoto ? lightboxList.findIndex(p => p.id === selectedPhoto.id) : -1;
  const stepLightbox = (delta: number) => {
    if (lightboxIndex < 0) return;
    const next = lightboxList[lightboxIndex + delta];
    if (next) setSelectedPhoto(next);
  };
  const lightboxTouchX = useRef<number | null>(null);

  useEffect(() => {
    if (!selectedPhoto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedPhoto(null);
      else if (e.key === 'ArrowRight') stepLightbox(1);
      else if (e.key === 'ArrowLeft') stepLightbox(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  // stepLightbox closes over lightboxIndex/lightboxList, both derived from
  // these deps, so the listener always sees the current position.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPhoto, displayedPhotos, freeAlbumPhotos]);

  // The persistent "Already paid? Unlock" pill in the sticky dock. Buyers were
  // scrolling past the gallery header without ever seeing the unlock action,
  // so it now lives in the always-visible dock - but only once an album is in
  // scope, because handleUnlockSubmit resolves the albumId from loaded photos
  // and would otherwise error. Deep links (?code=) auto-verify the album, so
  // paid buyers arriving from their email see the pill immediately.
  const unlockAlbumInScope = Boolean(
    displayedPhotos.find(p => p.albumId) || allPhotos.find(p => p.albumId)
  );

  /** Leave the album and start again. */
  const startOver = () => {
    setFreeAlbumTitle('');
    setFreeAlbumPhotographer('');
    setAllPhotos([]);
    setDisplayedPhotos([]);
    setPurchaseNotice(null);
    setIsCodeSubmitted(false);
    setIsFiltered(false);
    setSelectedPhotoIds(new Set());
    setSelectedPhoto(null);
    clearSelfie();
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  return {
    inviteCode, setInviteCode, scopeEventId, setScopeEventId, inviteError, setInviteError, isCodeSubmitted, setIsCodeSubmitted,
    isLoadingAlbum, setIsLoadingAlbum, allPhotos, setAllPhotos, displayedPhotos, setDisplayedPhotos, isFiltered, setIsFiltered,
    selectedPhotoIds, setSelectedPhotoIds, selectedFreePhotoIds, setSelectedFreePhotoIds, purchaseRefid, setPurchaseRefid, xentriModalOpen, setXentriModalOpen,
    pendingPurchase, setPendingPurchase, purchaseNotice, setPurchaseNotice, pendingDonationAmount, setPendingDonationAmount, buyerId, setBuyerId,
    guestCheckoutAlbumId, setGuestCheckoutAlbumId, buyerAlbumId, setBuyerAlbumId, detailsOpen, setDetailsOpen, detailsName, setDetailsName,
    detailsEmail, setDetailsEmail, detailsLoading, setDetailsLoading, detailsError, setDetailsError, unlockOpen, setUnlockOpen,
    unlockMode, setUnlockMode, unlockCodeInput, setUnlockCodeInput, unlockEmailInput, setUnlockEmailInput, unlockLoading, setUnlockLoading,
    unlockError, setUnlockError, recentUnlockCode, setRecentUnlockCode, isScanModalOpen, setIsScanModalOpen, isScanning, setIsScanning,
    scanError, setScanError, uploadedPreview, setUploadedPreview, uploadedFile, setUploadedFile, isCameraActive, setIsCameraActive,
    cameraRefused, setCameraRefused, selectedPhoto, setSelectedPhoto, albumCurrencySymbol, setAlbumCurrencySymbol, currencyRates, setCurrencyRates,
    freeAlbumFlow, setFreeAlbumFlow, freeAlbumEmail, setFreeAlbumEmail, freeAlbumId, setFreeAlbumId, freeAlbumTitle, setFreeAlbumTitle,
    freeAlbumPhotographer, setFreeAlbumPhotographer, freeAlbumPhotos, setFreeAlbumPhotos, freeAlbumExpiresAt, setFreeAlbumExpiresAt, freeAlbumError, setFreeAlbumError,
    freeAlbumLoading, setFreeAlbumLoading, freeAlbumPublic, setFreeAlbumPublic, freeAlbumOtp, setFreeAlbumOtp, freeAttemptsLeft, setFreeAttemptsLeft,
    freeShake, setFreeShake, freeLockedUntil, setFreeLockedUntil, freeResendAt, setFreeResendAt, freeAlbumMax, setFreeAlbumMax,
    freeAlbumPricePerExtra, setFreeAlbumPricePerExtra, freeAlbumCurrencyId, setFreeAlbumCurrencyId, freeAlbumCurrencyAbbr, setFreeAlbumCurrencyAbbr, freeIsProcessing, setFreeIsProcessing,
    freeStatusMsg, setFreeStatusMsg, freeExtrasInFlight, setFreeExtrasInFlight, freeAcquiredIds, setFreeAcquiredIds, freeCapWarnShown, setFreeCapWarnShown,
    freeCapWarnOpen, setFreeCapWarnOpen, isOccluded, setIsOccluded, photoRatios, setPhotoRatios, loadedPhotoIds, setLoadedPhotoIds,
    scopeTitle, pendingBuyRef, fileInputRef, videoRef, canvasRef, streamRef, freeSubmitting, freeLockSeconds,
    freeResendSeconds, legacyEmailRef, handleInviteSubmit, handleFileSelect, takeFile, handleStartScan, handleShowAll, stopCamera,
    clearSelfie, resetScanModal, reopenWithCode, handleFreeAlbumRequestAccess, handleFreeAlbumVerify, handleFreeAlbumResendOtp, maskEmail, handleFreePhotoDownload,
    applyFreeAlbumPricing, getCappedSelectionInfo, downloadFreeSelected, handleFreeCappedDownload, toggleFreePhotoSelected, viewerId, triggerPhotoDownload, downloadPurchasedPhoto,
    togglePhotoSelected, getPurchaseContext, proceedToPayment, openPurchaseModal, handleBulkBuy, handleBulkDownload, handleSingleBuy, handlePurchaseSuccess,
    handleAlreadyPurchased, handleDetailsSubmit, handleUnlockSubmit, handleDownloadClick, startCamera, capturePhoto, markPhotoLoaded, lightboxList,
    lightboxIndex, stepLightbox, lightboxTouchX, unlockAlbumInScope,
    startOver,
  };
}
export type Find = ReturnType<typeof usePhotos>;
