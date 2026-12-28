'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { API_ENDPOINTS } from '@/lib/api/config';
import { type CurrencyCode, useLiveRates } from './PaymentCurrencyPreview';
import {
  initiateXentriPayTip,
  initiateXentriPayStreaming,
  initiateXentriPayment,
  initiateXentriPayDonation,
  initiateXentriPayPhotoPurchase,
  initiateXentriPayAlbumPurchase,
  initiateAnonymousStreamingPayment,
  checkAnonymousPaymentStatus,
  pollXentriPayStatus,
  type XentriPayResponse,
  type XentriPayStatusResponse,
} from '@/lib/APIs/payments/xentripay';
import { useGeoPaymentStatus } from '@/app/hooks/useGeoPaymentStatus';
import DonationPromptModal from './DonationPromptModal';
import { usePaymentCountry } from '@/lib/payments/usePaymentCountry';
import { usePaymentOptions } from '@/lib/payments/usePaymentOptions';
import PayWindow, { type PayFace } from './payments/PayWindow';
import { usePayCopy } from './payments/payCopy';
import { useNight } from '../booking/night';
import { iconForOperator } from '@/lib/payments/operatorIcons';
import { isUnknownStartOutcome } from '@/lib/APIs/payments/startOutcome';
import type { PhoneValue } from './phone/InternationalPhoneInput';

// ==================== Types ====================

export type PaymentType = 'booking' | 'tip' | 'streaming' | 'donation' | 'photo_purchase' | 'album_purchase' | 'multi_album_purchase' | 'free_album_unlock';

export interface XentriPayModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (refid: string) => void;
  /** `unknown`: the money may have left. Leave this window open then, it says what to do first. */
  onError?: (error: string, kind?: 'unknown') => void;
  // Fires when initiate-album-purchase returns 409 for photos the buyer already owns
  onAlreadyPurchased?: (photoIds: string[]) => void;
  amount: number;
  currencyCode: string;
  currencyId: string;
  paymentType: PaymentType;
  title?: string;
  subtitle?: string;
  // For booking payments - use existing declaration or eventId
  declarationId?: string;
  // For tip/streaming/photo_purchase - need event context
  eventId?: string;
  // For donation payments
  donationId?: string;
  // For streaming payments - optional donation amount added on top of gift
  donationAmount?: number;
  // Anonymous viewer ID - triggers public payment flow (no auth required)
  viewerId?: string;
  /**
   * For streaming group-access purchases. The backend re-computes
   * streamFee × viewerCount × (1 − groupDiscount/100) server-side, so
   * passing this through is what makes group pricing actually charge
   * the right amount instead of falling back to per-viewer.
   */
  viewerCount?: number;
  // For free_album_unlock - the archived free album's code or public link token
  unlockCode?: string;
  // For album_purchase - paid face-search photos
  albumId?: string;
  photoIds?: string[];
  buyerId?: string;
  // For multi_album_purchase - face-scan that matched photos across multiple
  // photographers' albums. One item per gallery; backend creates N
  // AlbumPurchase rows sharing one refid so each photographer gets their
  // correct slice of revenue.
  multiAlbumItems?: import('@/lib/APIs/payments/xentripay').MultiAlbumPurchaseItem[];
  // Guest-buyer email for content-album purchases (no auth, no buyerId).
  // Passes through to the backend so the post-purchase ZIP+email flow
  // has someone to send to.
  viewerEmail?: string;
  // Dark theme to match viewer auth modal
  darkMode?: boolean;
  // Show donation prompt after payment method selection
  showDonationPrompt?: boolean;
  // Callback when donation amount changes (from internal donation step)
  onDonationAmountChange?: (amount: number) => void;
  // Skip the per-event IP geo-check entirely (always treat as allowed).
  // Used for live events: spot-reservation geo-restrictions only apply to
  // upcoming events - once the event is live, anyone who paid can join.
  skipEventGeoCheck?: boolean;
}

type PaymentStep = 'method' | 'donation' | 'processing' | 'success' | 'failed';

const FALLBACK_DONATION_TIERS = [500, 1000, 2000, 5000];

// ==================== Payment Methods ====================
//
// The list used to be the three constants below (MTN/Airtel/Card,
// Rwanda-only). It's now built at render time from
// usePaymentOptions(country) so the same modal shows M-Pesa in Kenya,
// MTN+AT+Vodafone in Ghana, etc. The shape is intentionally identical
// (id / name / image / provider) so the existing tile rendering and
// geo-check filters keep working untouched.

type PaymentMethodTile = {
  id: string;        // lowercase, used for selection state ("mtn", "airtel", "card", "mpesa", …)
  name: string;
  image: string;     // /public icon path; "card" gets /cards.png, operators map by iconKey
  provider: string;  // value sent to the backend ("MTN", "AIRTEL", "MPESA", "CARD")
};

// Cards are offered in every market. Mobile money is offered only for the
// operators the backend returns for the buyer's country, so while the country is
// unknown, still loading or unsupported nothing falls back to Rwanda's MTN/Airtel.
const CARD_METHOD: PaymentMethodTile = { id: 'card', name: 'VISA & Master Card', image: '/cards.png', provider: 'CARD' };

// ==================== Component ====================

const XentriPayModal: React.FC<XentriPayModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  onError,
  onAlreadyPurchased,
  amount,
  currencyCode,
  currencyId,
  paymentType,
  title,
  subtitle,
  declarationId,
  eventId,
  donationId,
  viewerId,
  viewerCount,
  unlockCode,
  albumId,
  photoIds,
  buyerId,
  multiAlbumItems,
  viewerEmail,
  donationAmount: donationAmountProp = 0,
  darkMode = false,
  showDonationPrompt = false,
  onDonationAmountChange,
  skipEventGeoCheck = false,
}) => {
  const c = usePayCopy(), pageNight = useNight();
  // State
  const [step, setStep] = useState<PaymentStep>('method');
  const [selectedMethod, setSelectedMethod] = useState<string | null>(null);
  const [phoneVal, setPhoneVal] = useState<PhoneValue | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refid, setRefid] = useState<string | null>(null);
  // How the payment ended when step === 'failed'. 'declined' = the gateway
  // definitively said FAILED (no charge landed) so retrying is safe.
  // 'unknown' = timeout / status-check error: the charge MAY have landed, so
  // per docs/PAYMENTS.md rule 2 we must NOT offer a retry - the buyer is
  // told to check their phone and email first.
  // Defaults to 'unknown' so a path that forgets to say which it is fails
  // safe, without a Retry. It used to default to 'declined' and only one path
  // set it, so a five-minute poll timeout told a buyer whose money may have
  // left "Payment declined. You were not charged." next to a Retry button.
  const [failureKind, setFailureKind] = useState<'declined' | 'unknown'>('unknown');
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const stopPollingRef = useRef<(() => void) | null>(null);
  // Every road into the failed step goes through here and names its kind.
  // Only an explicit gateway FAILED is 'declined'.
  const fail = (kind: 'declined' | 'unknown', message: string) => {
    setFailureKind(kind);
    setError(message);
    setStep('failed');
  };

  // Multi-country payment options. Country is IP-detected on first
  // render (with localStorage cache for manual overrides), and the
  // operator list is fetched from /api/remote/public/payments/options
  // for that country. Falls back to the RW hardcoded list while the
  // hooks resolve. Until then, and whenever the country is unknown or has no
  // mobile-money coverage, only the card option is shown.
  const { country: detectedCountry, setCountry, loading: countryLoading } = usePaymentCountry();
  const { options: paymentOptions, supported: countrySupported, loading: optionsLoading }
      = usePaymentOptions(detectedCountry);
  const [showCountryPicker, setShowCountryPicker] = useState(false);

  const paymentMethods: PaymentMethodTile[] = React.useMemo(() => {
    if (!paymentOptions) return [CARD_METHOD];
    const tiles: PaymentMethodTile[] = paymentOptions.operators.map(op => ({
      id: op.id.toLowerCase(),
      name: op.name,
      image: iconForOperator(op.iconKey),
      provider: op.id, // backend expects canonical UPPER provider name
    }));
    if (paymentOptions.supportsCard) {
      tiles.push(CARD_METHOD);
    }
    return tiles;
  }, [paymentOptions]);

  // A method that is no longer on offer (country changed, options reloaded) cannot stay selected.
  useEffect(() => {
    setSelectedMethod((cur) => (cur && !paymentMethods.some((m) => m.id === cur) ? null : cur));
  }, [paymentMethods]);

  // Internal donation state (used when showDonationPrompt is true).
  // The donation tiers/exchange-rate state below is now legacy - the
  // standalone DonationPromptModal owns that fetch/state internally. We
  // keep `internalDonationAmount` so the chosen donation flows back into
  // handlePay and the existing donation-tracking analytics.
  const [internalDonationAmount, setInternalDonationAmount] = useState(0);
  const [donationTiers, setDonationTiers] = useState<number[]>(FALLBACK_DONATION_TIERS);
  const [selectedDonationTier, setSelectedDonationTier] = useState<number | null>(null);
  const [customDonationAmount, setCustomDonationAmount] = useState('');
  const [isCustomDonation, setIsCustomDonation] = useState(false);
  const [donationExchangeRate, setDonationExchangeRate] = useState(1);

  // Controls the standalone DonationPromptModal overlay - opened when the
  // user clicks "Continue" on the method step (if showDonationPrompt is on).
  const [showDonationOverlay, setShowDonationOverlay] = useState(false);

  // Effective donation amount: internal (from donation step) or external prop
  const donationAmount = showDonationPrompt ? internalDonationAmount : donationAmountProp;

  // Check geo-restriction status
  const geoStatus = useGeoPaymentStatus();

  // Per-event geo-restriction state (automatic detection via IP)
  const [eventGeoCheck, setEventGeoCheck] = useState<{
    allowed: boolean;
    reason?: string;
    userCity?: string;
    userCountry?: string;
    allowedPaymentMethods?: string[];
  } | null>(null);
  const [geoCheckLoading, setGeoCheckLoading] = useState(false);

  // Fetch donation tiers
  const fetchDonationTiers = useCallback(async () => {
    try {
      const baseUrl = (process.env.NEXT_PUBLIC_API_URL || 'https://backend.connekyt.com').replace(/\/$/, '');
      const res = await fetch(`${baseUrl}${API_ENDPOINTS.PUBLIC.DONATION_TIERS}`);
      if (res.ok) {
        const json = await res.json();
        const data = json.data;
        if (data?.tiers?.length) {
          setDonationTiers(data.tiers.map((t: { amount: number }) => t.amount));
        }
        if (data?.exchangeRates && currencyCode && data.baseCurrency && currencyCode !== data.baseCurrency) {
          const base = data.exchangeRates[data.baseCurrency];
          const target = data.exchangeRates[currencyCode];
          if (base?.rateToUsd && target?.rateToUsd) {
            setDonationExchangeRate(target.rateToUsd / base.rateToUsd);
          }
        }
      }
    } catch { /* use fallback tiers */ }
  }, [currencyCode]);

  // Reset state when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setStep('method');
      setSelectedMethod(null);
      setPhoneVal(null);
      setLoading(false);
      setError(null);
      setRefid(null);
      setPaymentUrl(null);
      setInternalDonationAmount(0);
      setSelectedDonationTier(null);
      setCustomDonationAmount('');
      setIsCustomDonation(false);
      if (showDonationPrompt) fetchDonationTiers();
    }
    return () => {
      if (stopPollingRef.current) {
        stopPollingRef.current();
        stopPollingRef.current = null;
      }
    };
  }, [isOpen]);

  // Automatic event geo-check based on IP address (only when modal opens).
  // Skipped entirely when skipEventGeoCheck is true - live events allow
  // anyone who has paid to join, regardless of country. Geo-restriction
  // only enforces for spot reservers on upcoming events.
  useEffect(() => {
    if (!isOpen) return;

    if (skipEventGeoCheck || !eventId) {
      setEventGeoCheck({ allowed: true });
      setGeoCheckLoading(false);
      return;
    }

    setGeoCheckLoading(true);
    setEventGeoCheck(null);
    const baseUrl = (process.env.NEXT_PUBLIC_API_URL || 'https://backend.connekyt.com').replace(/\/$/, '');

    fetch(`${baseUrl}/api/remote/events/${eventId}/geo-check`)
      .then(res => {
        if (!res.ok) throw new Error('Geo check failed');
        return res.json();
      })
      .then(result => {
        setEventGeoCheck({
          allowed: result.allowed,
          reason: result.blockReason,
          userCity: result.userCity,
          userCountry: result.userCountry,
          allowedPaymentMethods: result.allowedPaymentMethods || [],
        });
      })
      .catch(err => {
        console.error('Geo check failed:', err);
        setEventGeoCheck({ allowed: true }); // Fail-open
      })
      .finally(() => {
        setGeoCheckLoading(false);
      });
  }, [isOpen, eventId, skipEventGeoCheck]);

  // Close modal when session expires so auth modal can take over
  useEffect(() => {
    if (!isOpen) return;
    const handleSessionExpired = () => {
      handleClose();
    };
    window.addEventListener('auth:session-expired', handleSessionExpired);
    return () => window.removeEventListener('auth:session-expired', handleSessionExpired);
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  // Lock body scroll while preserving scroll position
  useEffect(() => {
    if (isOpen) {
      // Save current scroll position
      const scrollY = window.scrollY;
      document.body.style.position = 'fixed';
      document.body.style.top = `-${scrollY}px`;
      document.body.style.width = '100%';
      document.body.style.overflow = 'hidden';

      return () => {
        // Restore scroll position
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.width = '';
        document.body.style.overflow = '';
        window.scrollTo(0, scrollY);
      };
    }
  }, [isOpen]);

  // Prevent accidental page reload while payment modal is open
  useEffect(() => {
    if (!isOpen || eventGeoCheck?.allowed === false) return; // nothing to lose where paying is not possible
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isOpen, eventGeoCheck?.allowed]);

  // Validate payment details
  const isValid = useCallback(() => {
    if (!selectedMethod) return false;
    if (selectedMethod === 'card') return true;
    return !!phoneVal?.isValid;
  }, [selectedMethod, phoneVal]);

  // Start payment status polling. Card payments need a grace period:
  // XentriPay reports FAILED on a freshly-created card session that the
  // user hasn't paid yet — without the grace window, polling flips the
  // modal to "Payment Failed" within seconds, before the user has even
  // typed their card number on the gateway page. Mobile money does NOT
  // need a grace period (user gets an SMS prompt and acts on it within
  // seconds, so FAILED there really means declined).
  const startPolling = useCallback((paymentRefid: string, isCard: boolean) => {
    if (stopPollingRef.current) {
      stopPollingRef.current();
    }

    // 3 minutes of grace for card flows — covers the typical time to read
    // the gateway page, type card details, and confirm. After that, FAILED
    // is treated as real.
    const cardGraceMs = 180_000;

    // Anonymous viewer: use public payment-status endpoint
    if (viewerId && eventId) {
      let attempts = 0;
      let stopped = false;
      const startedAt = Date.now();
      const poll = async () => {
        if (stopped) return;
        attempts++;
        try {
          const res = await checkAnonymousPaymentStatus(eventId, { viewerId, refid: paymentRefid });
          if (stopped) return;
          if (res.success && res.data) {
            if (res.data.status === 'SUCCESS') { setStep('success'); setTimeout(() => onSuccess(paymentRefid), 500); return; }
            if (res.data.status === 'FAILED') {
              // Card grace: ignore early FAILEDs so the user gets time
              // to complete the gateway checkout.
              if (isCard && Date.now() - startedAt < cardGraceMs) {
                if (attempts >= 150) { fail('unknown', 'Payment is taking longer than expected.'); return; }
                setTimeout(poll, 2000);
                return;
              }
              fail('declined', 'The provider reported this payment as failed.'); return;
            }
          }
          if (attempts >= 150) { fail('unknown', 'Payment is taking longer than expected.'); return; }
          setTimeout(poll, 2000);
        } catch {
          if (stopped) return;
          if (attempts >= 150) { fail('unknown', 'Unable to check payment status.'); return; }
          setTimeout(poll, 2000);
        }
      };
      setTimeout(poll, 2000);
      stopPollingRef.current = () => { stopped = true; };
      return;
    }

    // ⚠ ADDING A PaymentType? Add it here too. See docs/PAYMENTS.md.
    //
    // Every buyer-facing purchase type must poll the PUBLIC status endpoint:
    // these buyers are anonymous, so the authenticated endpoint is refused
    // client-side before a request is even made. Omitting
    // 'multi_album_purchase' here meant the entire browse-photos checkout
    // polled the authenticated route, spun for five minutes, and then told a
    // buyer whose money had already been taken that their payment failed -
    // and offered them a Retry button that charges them again.
    const usePublicStatus = paymentType === 'donation'
      || paymentType === 'album_purchase'
      || paymentType === 'multi_album_purchase'
      || paymentType === 'free_album_unlock';
    stopPollingRef.current = pollXentriPayStatus(
      paymentRefid,
      {
        onSuccess: (_data: XentriPayStatusResponse) => {
          setStep('success');
          setTimeout(() => {
            onSuccess(paymentRefid);
          }, 500);
        },
        // onFailure fires only on an explicit gateway FAILED past the card
        // grace window. onError is every timeout and status-check error: the
        // charge may have landed, so it must never offer a retry.
        onFailure: (_data: XentriPayStatusResponse) => {
          fail('declined', 'The provider reported this payment as failed.');
        },
        onError: (errorMsg: string) => {
          fail('unknown', errorMsg || 'Unable to check payment status.');
        },
      },
      2000,
      150,
      usePublicStatus,
      isCard ? cardGraceMs : 0
    );
  }, [onSuccess, paymentType, viewerId, eventId]);

  // Handle payment initiation
  const handlePay = async (overrideDonationAmount?: number) => {
    if (!isValid()) return;

    const method = paymentMethods.find(m => m.id === selectedMethod);
    if (!method) return;

    const effectiveDonation = overrideDonationAmount !== undefined ? overrideDonationAmount : donationAmount;
    const hasEffectiveDonation = effectiveDonation > 0;

    const isCard = selectedMethod === 'card';
    const paymentMethodType = isCard ? 'CARD' : 'MOBILE_MONEY';

    // Open the card-payment tab SYNCHRONOUSLY, before any await. Mobile
    // browsers (iOS Safari, Chrome on Android) block window.open() that is
    // called after a microtask boundary because the user-gesture chain is
    // broken — that was the "popup blocked → payment failed" path users hit
    // on phones when paying with Visa/Mastercard. We open about:blank now
    // (still inside the click handler) and navigate it to the real gateway
    // URL once the initiate-API responds below. If the browser refused even
    // this sync open (aggressive blocker), we fall back to a same-tab
    // redirect after the URL arrives — card flow leaves the page anyway.
    const cardPaymentWindow: Window | null = isCard ? window.open('about:blank', '_blank') : null;

    // Wire format per the backend audit: international digits, no '+'
    // (e.g. "250788123456"). Every request body below sends this as `phone`.
    const phone = phoneVal?.digits ?? '';

    setLoading(true);
    setError(null);
    // Use production URL for http (localhost), keep current URL for https (production)
    const currentUrl = window.location.href;
    const redirectUrl = isCard
      ? (currentUrl.startsWith('http://') ? 'https://connekyt.com' : currentUrl)
      : undefined;

    try {
      let response: { success: boolean; data?: XentriPayResponse; error?: string };

      // Country drives backend gateway routing: PawaPay for non-RW,
      // XentriPay backup for RW. Spread conditionally so we don't send
      // a `country: null` field — backend then falls back to IP geo.
      const countryField = detectedCountry ? { country: detectedCountry } : {};

      if (paymentType === 'booking' && (declarationId || eventId)) {
        response = await initiateXentriPayment({
          declarationId,
          eventId,
          ...(hasEffectiveDonation ? { donationAmount: effectiveDonation } : {}),
          ...(isCard ? {} : { phone, telecomProvider: method.provider }),
          paymentMethod: paymentMethodType,
          redirectUrl,
          ...countryField,
        });
      } else if (paymentType === 'tip' && eventId) {
        response = await initiateXentriPayTip({
          eventId,
          amount,
          currencyId,
          ...(hasEffectiveDonation ? { donationAmount: effectiveDonation } : {}),
          ...(isCard ? {} : { phone, telecomProvider: method.provider }),
          paymentMethod: paymentMethodType,
          redirectUrl,
          ...countryField,
        });
      } else if (paymentType === 'streaming' && eventId) {
        if (viewerId) {
          // Anonymous viewer - use public endpoint (no auth)
          response = await initiateAnonymousStreamingPayment(eventId, {
            viewerId,
            amount,
            currencyId,
            ...(hasEffectiveDonation ? { donationAmount: effectiveDonation } : {}),
            ...(viewerCount && viewerCount > 1 ? { viewerCount } : {}),
            ...(isCard ? {} : { phone, telecomProvider: method.provider }),
            paymentMethod: paymentMethodType,
            redirectUrl,
            ...countryField,
          });
        } else {
          response = await initiateXentriPayStreaming({
            eventId,
            amount,
            currencyId,
            ...(hasEffectiveDonation ? { donationAmount: effectiveDonation } : {}),
            ...(isCard ? {} : { phone, telecomProvider: method.provider }),
            paymentMethod: paymentMethodType,
            redirectUrl,
            ...countryField,
          });
        }
      } else if (paymentType === 'donation' && donationId) {
        response = await initiateXentriPayDonation({
          donationId,
          phone,
          telecomProvider: method.provider,
          paymentMethod: paymentMethodType,
          redirectUrl,
          ...countryField,
        });
      } else if (paymentType === 'photo_purchase' && eventId) {
        response = await initiateXentriPayPhotoPurchase({
          eventId,
          amount,
          currencyId,
          ...(hasEffectiveDonation ? { donationAmount: effectiveDonation } : {}),
          ...(isCard ? {} : { phone, telecomProvider: method.provider }),
          paymentMethod: paymentMethodType,
          redirectUrl,
          ...countryField,
        });
      } else if (paymentType === 'album_purchase' && albumId && photoIds && photoIds.length > 0 && buyerId) {
        response = await initiateXentriPayAlbumPurchase({
          albumId,
          buyerId,
          photoIds,
          amount,
          currencyId,
          ...(hasEffectiveDonation ? { donationAmount: effectiveDonation } : {}),
          ...(isCard ? {} : { phone, telecomProvider: method.provider }),
          paymentMethod: paymentMethodType,
          redirectUrl,
          ...countryField,
        });
      } else if (paymentType === 'free_album_unlock' && unlockCode) {
        // A viewer of an archived free album pays the archive fee. No account, so the code is the key.
        const { initiateFreeAlbumUnlock } = await import('@/lib/APIs/public/free-album-unlock/route');
        response = await initiateFreeAlbumUnlock({
          code: unlockCode,
          ...(viewerEmail ? { email: viewerEmail } : {}),
          ...(isCard ? {} : { phone, telecomProvider: method.provider }),
          paymentMethod: paymentMethodType,
          redirectUrl,
          ...countryField,
        });
      } else if (paymentType === 'multi_album_purchase' && multiAlbumItems && multiAlbumItems.length > 0) {
        // Cross-photographer purchase. The backend creates N PENDING
        // AlbumPurchase rows sharing one refid; one XentriPay collection
        // covers the total. Each photographer settles independently on
        // SUCCESS so per-album revenue is correct end-to-end.
        const { initiateMultiAlbumPurchase } = await import('@/lib/APIs/payments/xentripay');
        response = await initiateMultiAlbumPurchase({
          items: multiAlbumItems,
          ...(buyerId ? { buyerId } : {}),
          ...(viewerEmail ? { viewerEmail } : {}),
          ...(hasEffectiveDonation ? { donationAmount: effectiveDonation, donationCurrency: currencyCode } : {}),
          phone,
          ...(isCard ? {} : { telecomProvider: method.provider }),
          paymentMethod: paymentMethodType,
          redirectUrl,
          ...countryField,
        }) as typeof response;
      } else {
        throw new Error('Invalid payment configuration');
      }

      if (!response.success || !response.data) {
        // 409: backend says some photos are already owned by this buyer
        const raw = response.data as unknown as { alreadyPurchased?: string[] } | undefined;
        if (paymentType === 'album_purchase' && raw?.alreadyPurchased?.length) {
          onAlreadyPurchased?.(raw.alreadyPurchased);
          if (cardPaymentWindow && !cardPaymentWindow.closed) cardPaymentWindow.close();
          return;
        }
        // The request did not come back clean and a prompt may already be on the buyer's phone: an unknown outcome,
        // never a form with a Pay button (docs/PAYMENTS.md rules 2 and 3).
        if (isUnknownStartOutcome(response)) {
          if (cardPaymentWindow && !cardPaymentWindow.closed) cardPaymentWindow.close();
          fail('unknown', 'We could not confirm that this payment started.');
          onError?.('We could not confirm that this payment started.', 'unknown');
          return;
        }
        throw new Error(response.error || 'Failed to initiate payment');
      }

      const data = response.data as XentriPayResponse;
      setRefid(data.refid);

      // For card payments, we need a paymentUrl to redirect to. If the
      // backend signals success but omits it, fail loudly here instead of
      // silently polling a refid that has no gateway session — that's what
      // caused "Payment Failed" with no link ever shown.
      if (isCard) {
        if (!data.paymentUrl) {
          if (cardPaymentWindow && !cardPaymentWindow.closed) cardPaymentWindow.close();
          throw new Error('Payment session created but no checkout URL was returned. Please try again.');
        }
        setPaymentUrl(data.paymentUrl);
        if (cardPaymentWindow && !cardPaymentWindow.closed) {
          try {
            cardPaymentWindow.location.href = data.paymentUrl;
          } catch {
            window.location.href = data.paymentUrl;
            return;
          }
        } else {
          window.location.href = data.paymentUrl;
          return;
        }
      }

      setStep('processing');
      startPolling(data.refid, isCard);
    } catch (err) {
      if (cardPaymentWindow && !cardPaymentWindow.closed) cardPaymentWindow.close();
      const raw = err instanceof Error ? err.message : '';
      let msg: string;
      if (isUnknownStartOutcome(undefined, err)) {
        // The initiate POST may have reached the gateway before the
        // connection dropped, so a prompt may already be on the buyer's
        // phone. That is an unknown outcome (docs/PAYMENTS.md rule 3).
        fail('unknown', 'The connection dropped while starting this payment.');
        onError?.('The connection dropped while starting this payment.', 'unknown');
        return;
      } else if (raw) {
        // Surface the backend/XentriPay reply verbatim so the user can act
        // on the real reason (amount too low, phone wrong format, provider
        // mismatch, etc.) instead of a generic hint.
        msg = raw;
      } else {
        msg = 'Could not initiate payment. Please try again or choose a different payment method.';
      }
      setError(msg);
      onError?.(msg);
    } finally {
      setLoading(false);
    }
  };

  // Handle retry
  const handleRetry = () => {
    setStep('method');
    setError(null);
    setRefid(null);
    setPaymentUrl(null);
    if (stopPollingRef.current) {
      stopPollingRef.current();
      stopPollingRef.current = null;
    }
  };

  // Handle close
  const handleClose = () => {
    if (stopPollingRef.current) {
      stopPollingRef.current();
      stopPollingRef.current = null;
    }
    onClose();
  };

  // Display currency for the whole modal. Defaults to USD (safe universal
  // default) and is controlled by the PaymentCurrencyPreview panel's
  // selector below - picking a new currency there re-renders every amount
  // in the modal (header, summaries, inputs, fee lines, success page).
  // The submit wire still carries the original `amount` + `currencyCode`
  // props unchanged - this is purely presentation.
  //
  // IMPORTANT: these hooks must sit ABOVE the `!isOpen` early return so the
  // hook order stays stable between open/closed renders (Rules of Hooks).
  // Default the display ("VIEW IN") currency to the event's own currency
  // so users see prices in the event's native unit first, not USD. They can
  // still flip to USD/EUR/etc. via the dropdown.
  const [displayCurrency, setDisplayCurrency] = React.useState<CurrencyCode>(
    () => ((currencyCode || 'RWF') as CurrencyCode)
  );
  const { format: formatLive } = useLiveRates();

  if (!isOpen) return null;

  const formatAmount = (val: number, to: CurrencyCode = displayCurrency) => {
    // One way to write money on every window: the currency first. While rates haven't loaded yet the amount stays in its own
    // currency, never a flash of an unconverted figure under another name.
    const from = (currencyCode || 'RWF') as CurrencyCode;
    return formatLive(val, from, to).replace(/^RF /, 'RWF ');
  };

  const totalAmount = amount + (donationAmount || 0);
  // Somebody who browses in dollars would otherwise see one figure here and another on their phone.
  const listed = (currencyCode || 'RWF') as CurrencyCode;
  const listedNote = listed !== displayCurrency ? c.listed(listed, formatAmount(totalAmount, listed), formatAmount(totalAmount)) : null;
  const face: PayFace = step === 'failed' ? failureKind : step === 'processing' || step === 'success' ? step
    : eventId && geoCheckLoading ? 'checking' : eventId && eventGeoCheck && !eventGeoCheck.allowed ? 'region' : 'method';
  const city = eventGeoCheck?.userCity && eventGeoCheck.userCity !== 'Unknown' ? `${eventGeoCheck.userCity}, ` : '';
  const asksMore = showDonationPrompt && paymentType !== 'donation';

  return (
    <PayWindow
      face={face} night={darkMode || pageNight} title={title || c.titles[paymentType] || c.titles.other} subtitle={subtitle}
      money={formatAmount(totalAmount)} parts={(donationAmount || 0) > 0 ? [{ label: paymentType === 'streaming' ? c.gift : c.payment, money: formatAmount(amount) }, { label: c.donation, money: formatAmount(donationAmount) }] : []}
      listedNote={listedNote} currency={displayCurrency} onCurrency={(v) => setDisplayCurrency(v as CurrencyCode)} held={paymentType === 'booking'}
      country={detectedCountry} onCountry={(iso2) => { setCountry(iso2); setSelectedMethod(null); }} picking={showCountryPicker} setPicking={setShowCountryPicker}
      momoMissing={!optionsLoading && !countryLoading && !countrySupported}
      methods={paymentMethods
        .filter((method) => {
          // Filter by the event geo-check's allowed methods at the CATEGORY level (mobile-money vs card): matching exact
          // provider names hid other countries' operators.
          const allowed = eventGeoCheck?.allowedPaymentMethods;
          if (!allowed || allowed.length === 0) return true;
          if (method.provider === 'CARD') return allowed.includes('CARD');
          return allowed.some((m) => m !== 'CARD');
        })
        .map((method) => ({ id: method.id, name: method.name, image: method.image, disabled: geoStatus.blocked || (method.id !== 'card' && geoStatus.disableMobileMoney) }))}
      method={selectedMethod} onMethod={setSelectedMethod} onPhone={setPhoneVal} phoneEnd={phoneVal?.digits?.slice(-3) ?? ''}
      geo={{ blocked: !geoStatus.loading && !!geoStatus.blocked, cardOnly: !geoStatus.loading && !!geoStatus.disableMobileMoney, message: geoStatus.message, country: geoStatus.country }}
      where={eventGeoCheck?.userCountry ? `${city}${eventGeoCheck.userCountry}` : undefined}
      error={error} ready={isValid()} loading={loading} asksMore={asksMore} onPay={() => { if (asksMore) setShowDonationOverlay(true); else handlePay(); }}
      onRetry={handleRetry} onClose={handleClose} refid={refid} cardUrl={paymentUrl}
    >
      {/* Asked after Continue. Either answer goes on to pay, with or without the donation. */}
      <DonationPromptModal
        isOpen={showDonationOverlay}
        currencyCode={currencyCode}
        paymentAmount={amount}
        dark={darkMode || pageNight}
        onSkip={() => {
          setShowDonationOverlay(false);
          setInternalDonationAmount(0);
          onDonationAmountChange?.(0);
          handlePay(0);
        }}
        onDonate={(amt) => {
          setShowDonationOverlay(false);
          setInternalDonationAmount(amt);
          onDonationAmountChange?.(amt);
          handlePay(amt);
        }}
      />
    </PayWindow>
  );
};

export default XentriPayModal;
