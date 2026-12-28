'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../providers/AuthProvider';
import { confirmYear } from '../../lib/farFutureDate';
import { type PhoneValue } from '../components/phone/InternationalPhoneInput';
import { login } from '@/lib/APIs/auth/login/route';
import { signup } from '@/lib/APIs/auth/signup/route';
import { verifyOtp } from '@/lib/APIs/auth/verify-otp/route';
import { unverifiedLoginCustomerId } from '@/lib/auth/otp-resend';
import { useOtpResend } from '@/lib/auth/useOtpResend';
import { useOtpRefusal } from '@/lib/auth/useOtpRefusal';
import { googleAuth } from '@/lib/APIs/auth/google/route';
import { useGoogleLogin } from '@/app/providers/useGoogleLogin';
import { deleteHybridDraft, durationBetween, getHybridDraft, getHybridOptions, previewMatchCount, publishMatchRequest, saveHybridDraft, type HybridOptions, type LocationCoverage, type MatchPreviewResult, type PhotographerType } from '@/lib/hybrid/hybridBooking';
import { DEFAULT_OFFER_DRAFT, deserializeDraftOfferDescription, getDeadlineCalendarDays, serializeDraftOfferDescription, serializeOfferBrief, type HybridOfferDraft } from '@/lib/hybrid/offerBrief';
import { analyzePackagesForDraft, fetchAllPlatformPackagesForPricing, type AnalyzedPhotographerPackage } from '@/lib/hybrid/packagePricingAnalyzer';
import { getKnockoutApiBase, useLocationSearch } from '@/lib/hybrid/locationSearch';

/**
 * Everything "Post my event" knows and does: the draft and its autosave, what it may cost, how many photographers fit, signing in and
 * publishing. It draws nothing; Offer.tsx does.
 */
export type OfferStep = 'select' | 'session' | 1 | 2 | 3 | 4 | 5 | 'auth' | 'done';
type Step = OfferStep;

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function nextWeekday(weekday: number, weeksAhead = 0): Date {
  const d = new Date();
  const diff = (weekday - d.getDay() + 7) % 7 || 7;
  d.setDate(d.getDate() + diff + weeksAhead * 7);
  return d;
}

export function addDaysToIso(baseIso: string, daysToAdd: number): string {
  const base = baseIso ? new Date(`${baseIso}T00:00:00`) : new Date();
  const safeBase = Number.isNaN(base.getTime()) ? new Date() : base;
  safeBase.setDate(safeBase.getDate() + daysToAdd);
  return isoDate(safeBase);
}

export function formatWithCommas(val: string | number): string {
  const digits = String(val ?? '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  return Number(digits).toLocaleString('en-US');
}

function parseNumericInput(val: string): number | undefined {
  const digits = (val || '').replace(/[^0-9]/g, '');
  if (!digits) return undefined;
  const n = Number(digits);
  return Number.isFinite(n) ? n : undefined;
}

function timeSlots(step: number): string[] {
  const out: string[] = [];
  for (let m = 0; m < 24 * 60; m += step) out.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`);
  return out;
}


export function useOffer({ isOpen, onClose, initialStep = 'session' }: { isOpen: boolean; onClose: () => void; initialStep?: 'select' | 'session' | 1 }) {
  const { isAuthenticated, user, login: authLogin } = useAuth();
  const [options, setOptions] = useState<HybridOptions | null>(null);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const [step, setStep] = useState<Step>(initialStep);

  const [draft, setDraft] = useState<HybridOfferDraft>(() => ({
    ...DEFAULT_OFFER_DRAFT,
    date: isoDate(nextWeekday(6, 1)),
  }));

  const [showOtherEventTypes, setShowOtherEventTypes] = useState(false);

  const [venueFocused, setVenueFocused] = useState(false);
  const [deliveryAddrFocused, setDeliveryAddrFocused] = useState(false);

  const { results: venueSearchResults, loadingGoogle: loadingVenueGoogle } = useLocationSearch(
    draft.venue,
    draft.city,
    isOpen && step === 1 && venueFocused,
  );

  const { results: deliveryAddrSearchResults, loadingGoogle: loadingDeliveryGoogle } = useLocationSearch(
    draft.printDeliveryAddress,
    draft.city,
    isOpen && step === 3 && draft.printCollectionMethod === 'Deliver to my home address' && deliveryAddrFocused,
  );

  const [photographerType] = useState<PhotographerType>('ANY');
  const [specialty] = useState('ANY');
  const [coverage] = useState<LocationCoverage>('SAME_CITY');
  const [windowHours, setWindowHours] = useState(24);

  const [preview, setPreview] = useState<MatchPreviewResult | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [platformPackages, setPlatformPackages] = useState<AnalyzedPhotographerPackage[]>([]);
  const [analyzingPackagesPreloader, setAnalyzingPackagesPreloader] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [discardingDraft, setDiscardingDraft] = useState(false);
  const [resumePromptDraft, setResumePromptDraft] = useState<{
    id: string;
    step: 1 | 2 | 3 | 4 | 5;
    draft: HybridOfferDraft;
    updatedAt?: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<{ eventId: string; invited: number; status: string } | null>(null);
  const createdEventIdRef = useRef<string | null>(null);

  // Inline Auth states (when user clicks Publish while logged out)
  const [authStep, setAuthStep] = useState<'login' | 'signup' | 'otp'>('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [signupFirst, setSignupFirst] = useState('');
  const [signupLast, setSignupLast] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPhoneVal, setSignupPhoneVal] = useState<PhoneValue | null>(null);
  const [signupPassword, setSignupPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [otpCustomerId, setOtpCustomerId] = useState('');
  const [otpEmail, setOtpEmail] = useState('');
  const [otpPassword, setOtpPassword] = useState('');
  const [otpValue, setOtpValue] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const otpResend = useOtpResend();
  const otpRefusal = useOtpRefusal();

  const updateDraft = useCallback((patch: Partial<HybridOfferDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  }, []);

  // Load options
  useEffect(() => {
    if (!isOpen) return;
    getHybridOptions()
      .then((o) => {
        setOptions(o);
        setWindowHours(o.defaultMatchWindowHours);
        setOptionsError(null);
      })
      .catch((e) => setOptionsError(e?.message || 'Could not load the event options.'));
  }, [isOpen]);

  // Match eventTypeKey with backend eventTypes ID
  useEffect(() => {
    if (!options?.eventTypes?.length) return;
    const match =
      options.eventTypes.find((t) => t.name.toLowerCase() === draft.eventTypeKey.toLowerCase()) ||
      options.eventTypes.find((t) => t.name.toLowerCase().includes(draft.eventTypeKey.toLowerCase()));
    if (match && match.id !== draft.eventTypeId) {
      updateDraft({ eventTypeId: match.id });
    }
  }, [options, draft.eventTypeKey, draft.eventTypeId, updateDraft]);

  // Reset / check saved draft on open
  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setResult(null);
    setResumePromptDraft(null);
    createdEventIdRef.current = null;
    setStep(initialStep);

    if (!isAuthenticated) return;
    let cancelled = false;
    getHybridDraft()
      .then((saved) => {
        if (cancelled || !saved || !saved.id) return;
        const restored = deserializeDraftOfferDescription(saved.description);
        if (restored) {
          setResumePromptDraft({
            id: saved.id,
            step: restored.step,
            draft: {
              ...restored.draft,
              date: saved.eventDate ? saved.eventDate.slice(0, 10) : restored.draft.date,
              startTime: saved.startTime ? saved.startTime.slice(0, 5) : restored.draft.startTime,
              endTime: saved.endTime ? saved.endTime.slice(0, 5) : restored.draft.endTime,
              city: saved.city || restored.draft.city,
              venue: saved.venue || restored.draft.venue,
            },
            updatedAt: saved.updatedAt,
          });
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [isOpen, initialStep, isAuthenticated]);

  const minutes = durationBetween(draft.startTime, draft.endTime);
  const slots = useMemo(() => timeSlots(options?.timeStepMinutes || 30), [options]);
  const cityInfo = options?.cities.find((c) => c.name === draft.city);
  const eventType = options?.eventTypes.find((t) => t.id === draft.eventTypeId);

  const clientCurrency = (options?.currency || 'RWF').toUpperCase();

  const packageAnalysis = useMemo(
    () => analyzePackagesForDraft(draft, minutes, platformPackages, clientCurrency),
    [draft, minutes, platformPackages, clientCurrency],
  );

  const clientEstimatedPricing = useMemo(
    () => ({
      low: packageAnalysis.low,
      recommended: packageAnalysis.recommended,
      priority: packageAnalysis.priority,
      isSmallEventTariff: (minutes || 360) / 60 < 7,
      isExpressMajorFloor: packageAnalysis.isExpressMajorFloor,
      minimumAllowedBudget: packageAnalysis.minimumAllowedBudget,
    }),
    [packageAnalysis, minutes],
  );

  const estimatedPricing = useMemo(() => {
    return clientEstimatedPricing;
  }, [clientEstimatedPricing]);

  const budgetRangePresets = useMemo(
    () =>
      clientEstimatedPricing.isExpressMajorFloor
        ? [
            { label: '7,000,000 – 8,500,000 RWF', min: 7000000, max: 8500000 },
            { label: '8,500,000 – 10,000,000 RWF', min: 8500000, max: 10000000 },
            { label: '10,000,000 – 15,000,000 RWF', min: 10000000, max: 15000000 },
            { label: '15,000,000+ RWF', min: 15000000, max: 25000000 },
          ]
        : [
            { label: 'Up to 100,000 RWF', min: 0, max: 100000 },
            { label: '100,000 – 200,000 RWF', min: 100000, max: 200000 },
            { label: '200,000 – 350,000 RWF', min: 200000, max: 350000 },
            { label: '350,000 – 600,000 RWF', min: 350000, max: 600000 },
            { label: '600,000 – 1,000,000 RWF', min: 600000, max: 1000000 },
            { label: '1,000,000+ RWF', min: 1000000, max: 2500000 },
          ],
    [clientEstimatedPricing.isExpressMajorFloor],
  );

  const clientBudgetNumbers = useMemo(() => {
    const min = parseNumericInput(draft.minBudgetInput);
    const max = parseNumericInput(draft.maxBudgetInput);
    return { min, max };
  }, [draft.minBudgetInput, draft.maxBudgetInput]);

  const effectiveBudget = useMemo((): { min?: number; max?: number } => {
    if (draft.pricingDecision === 'RECOMMENDED') {
      const target =
        draft.packageOption === 'WITHIN_BUDGET'
          ? estimatedPricing.low
          : draft.packageOption === 'PRIORITY'
            ? estimatedPricing.priority
            : estimatedPricing.recommended;
      return {
        min: Math.max(50000, Math.round((target * 0.9) / 10000) * 10000),
        max: target,
      };
    }
    return {
      min: clientBudgetNumbers.min,
      max: clientBudgetNumbers.max ?? clientEstimatedPricing.recommended,
    };
  }, [
    draft.pricingDecision,
    draft.packageOption,
    estimatedPricing,
    clientBudgetNumbers,
    clientEstimatedPricing.recommended,
  ]);

  const generatedEventTitle = useMemo(() => {
    const typeName = draft.eventTypeKey || eventType?.name || 'Event';
    return draft.city ? `${typeName} in ${draft.city}` : typeName;
  }, [draft.eventTypeKey, eventType?.name, draft.city]);

  const fetchPreview = useCallback(async () => {
    if (!draft.date || !draft.city || !isAuthenticated) return;
    setPreviewLoading(true);
    try {
      const res = await previewMatchCount({
        eventDate: draft.date,
        startTime: `${draft.startTime}:00`,
        endTime: `${draft.endTime}:00`,
        city: draft.city,
        latitude: cityInfo?.latitude,
        longitude: cityInfo?.longitude,
        photographerType,
        minBudget: effectiveBudget.min,
        maxBudget: effectiveBudget.max,
        currency: 'RWF',
        specialty: eventType?.name || draft.eventTypeKey,
        photographerSpecialty: specialty,
        locationCoverage: coverage,
        coverageMode: draft.coverageMode,
        clientType: draft.clientType,
        editedPhotos: draft.coverageMode === 'VIDEO' ? 0 : draft.editedPhotos,
        shortVideosQty: draft.coverageMode === 'PHOTOGRAPHY' ? 0 : draft.shortVideosQty,
        shortVideosDuration: draft.shortVideosDuration,
        longVideosQty: draft.coverageMode === 'PHOTOGRAPHY' ? 0 : draft.longVideosQty,
        longVideosDuration: draft.longVideosDuration,
        instantUpdates: draft.instantUpdates,
        digitalDeliveryDays: Math.max(1, Math.round(getDeadlineCalendarDays(draft.digitalDeadline))),
        hasLiveStream: draft.liveStream,
        allowWishInvites: draft.instantWishesAndMemories,
        photoBooksQty: draft.photoBooksQty,
        photoBookSize: draft.photoBookSize,
        photoBookPhotos: draft.photoBookPhotos,
        photoAlbumsQty: draft.photoAlbumsQty,
        photoAlbumSize: draft.photoAlbumSize,
        photoAlbumPrints: draft.photoAlbumPrints,
        wallPortraitsQty: draft.wallPortraitsQty,
        wallPortraitSize: draft.wallPortraitSize,
        wallPortraitFrame: draft.wallPortraitFrame,
        printProductionTime: draft.printProductionTime,
        printProposedDate: draft.printProposedDate || undefined,
        printCollectionMethod: draft.printCollectionMethod,
        editingStyle: draft.editingStyle,
        usageRights: draft.usageRights,
      });
      setPreview(res);
    } catch {
      setPreview(null);
    } finally {
      setPreviewLoading(false);
    }
  }, [draft, cityInfo, photographerType, effectiveBudget, eventType, specialty, coverage, isAuthenticated]);

  // Background autosave when signed in
  useEffect(() => {
    if (!isOpen || !isAuthenticated) return;
    if (step !== 1 && step !== 2 && step !== 3 && step !== 4 && step !== 5) return;
    if (!draft.date || !draft.city) return;

    const timer = setTimeout(async () => {
      try {
        setSavingDraft(true);
        const saved = await saveHybridDraft({
          eventId: createdEventIdRef.current || undefined,
          title: generatedEventTitle,
          eventType: eventType?.name || draft.eventTypeKey,
          eventCategoryId: draft.eventTypeId || undefined,
          eventDate: draft.date,
          startTime: `${draft.startTime}:00`,
          endTime: `${draft.endTime}:00`,
          city: draft.city,
          venue: draft.venue.trim() || undefined,
          location: [draft.venue.trim(), draft.city, options?.country].filter(Boolean).join(', '),
          latitude: cityInfo?.latitude,
          longitude: cityInfo?.longitude,
          description: serializeDraftOfferDescription(draft, minutes, step),
          minBudget: effectiveBudget.min,
          maxBudget: effectiveBudget.max,
          hasLiveStream: draft.liveStream,
          allowWishInvites: draft.instantWishesAndMemories,
          minimumPhotos: draft.coverageMode === 'VIDEO' ? 0 : draft.editedPhotos,
          draftStep: step,
        });
        if (saved?.id) {
          createdEventIdRef.current = saved.id;
        }
      } catch {
        // Silent background autosave
      } finally {
        setSavingDraft(false);
      }
    }, 900);

    return () => clearTimeout(timer);
  }, [
    isOpen,
    isAuthenticated,
    step,
    draft,
    minutes,
    generatedEventTitle,
    eventType?.name,
    options?.country,
    cityInfo?.latitude,
    cityInfo?.longitude,
    effectiveBudget.min,
    effectiveBudget.max,
  ]);

  useEffect(() => {
    if (!isOpen || (step !== 3 && step !== 4 && step !== 5)) return;
    const t = setTimeout(fetchPreview, 350);
    return () => clearTimeout(t);
  }, [isOpen, step, fetchPreview]);

  const executePublish = useCallback(async () => {
    setSubmitting(true);
    setErrorMsg(null);
    const briefInstructions = serializeOfferBrief(draft, minutes);
    try {
      let eventId = createdEventIdRef.current;
      if (!eventId) {
        const savedDraft = await saveHybridDraft({
          title: generatedEventTitle,
          eventType: eventType?.name || draft.eventTypeKey,
          eventCategoryId: draft.eventTypeId || undefined,
          eventDate: draft.date,
          startTime: `${draft.startTime}:00`,
          endTime: `${draft.endTime}:00`,
          city: draft.city,
          venue: draft.venue.trim() || undefined,
          location: [draft.venue.trim(), draft.city, options?.country].filter(Boolean).join(', '),
          latitude: cityInfo?.latitude,
          longitude: cityInfo?.longitude,
          description: briefInstructions,
          minBudget: effectiveBudget.min,
          maxBudget: effectiveBudget.max,
          hasLiveStream: draft.liveStream,
          allowWishInvites: draft.instantWishesAndMemories,
          minimumPhotos: draft.coverageMode === 'VIDEO' ? 0 : draft.editedPhotos,
          draftStep: 5,
        });
        if (savedDraft?.id) {
          eventId = savedDraft.id;
          createdEventIdRef.current = eventId;
        }
      }

      if (!eventId) {
        const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
        const res = await fetch(`${getKnockoutApiBase()}/api/remote/customer/events/book`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            title: generatedEventTitle,
            description: briefInstructions,
            eventCategoryId: draft.eventTypeId || undefined,
            eventType: eventType?.name || draft.eventTypeKey,
            eventDate: draft.date,
            startTime: `${draft.startTime}:00`,
            endTime: `${draft.endTime}:00`,
            location: [draft.venue.trim(), draft.city, options?.country].filter(Boolean).join(', '),
            eventVisibility: 'PUBLIC',
            hasLiveStream: draft.liveStream,
            allowWishInvites: draft.instantWishesAndMemories,
            minimumPhotos: draft.coverageMode === 'VIDEO' ? 0 : draft.editedPhotos,
            minBudget: effectiveBudget.min,
            maxBudget: effectiveBudget.max,
          }),
        });
        const body = await res.json().catch(() => null);
        if (!res.ok || body?.action !== 1) {
          throw new Error(body?.message || 'Could not create your event. Please try again.');
        }
        eventId = String(body?.data?.event?.id || body?.data?.eventId || body?.data?.id || '');
        if (!eventId) throw new Error('Could not create your event. Please try again.');
        createdEventIdRef.current = eventId;
      }

      const posted = await publishMatchRequest(eventId, {
        title: generatedEventTitle,
        eventDate: draft.date,
        startTime: `${draft.startTime}:00`,
        endTime: `${draft.endTime}:00`,
        location: [draft.venue.trim(), draft.city, options?.country].filter(Boolean).join(', '),
        photographerType,
        minBudget: effectiveBudget.min,
        maxBudget: effectiveBudget.max,
        currency: 'RWF',
        locationCoverage: coverage,
        specialty: eventType?.name || draft.eventTypeKey,
        photographerSpecialty: specialty,
        city: draft.city,
        country: options?.country,
        venue: draft.venue.trim() || undefined,
        latitude: cityInfo?.latitude,
        longitude: cityInfo?.longitude,
        instructions: briefInstructions,
        expirationHours: windowHours,
        hasLiveStream: draft.liveStream,
        allowWishInvites: draft.instantWishesAndMemories,
        minimumPhotos: draft.coverageMode === 'VIDEO' ? 0 : draft.editedPhotos,
        clientType: draft.clientType,
        digitalDeliveryDays: Math.max(1, Math.round(getDeadlineCalendarDays(draft.digitalDeadline))),
        printDeliveryMethod: draft.printCollectionMethod,
        printDeliveryAddress:
          draft.printCollectionMethod === 'Deliver to my home address'
            ? draft.printDeliveryAddress.trim() || undefined
            : undefined,
        printProposedDate:
          draft.printProductionTime === 'Propose production & handover date'
            ? draft.printProposedDate || undefined
            : undefined,
      });

      setResult({
        eventId,
        invited: posted.invitedCount ?? 0,
        status: posted.status ?? 'MATCHING',
      });
      setStep('done');
    } catch (e: any) {
      setErrorMsg(e?.message || 'Could not publish your event offer. Please try again.');
      setStep(5);
    } finally {
      setSubmitting(false);
    }
  }, [
    draft,
    minutes,
    generatedEventTitle,
    eventType?.name,
    options?.country,
    cityInfo?.latitude,
    cityInfo?.longitude,
    effectiveBudget.min,
    effectiveBudget.max,
    photographerType,
    coverage,
    specialty,
    windowHours,
  ]);

  const handlePublishClick = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('authToken') : null;
    if (!isAuthenticated && !token) {
      setAuthError('');
      setStep('auth');
      return;
    }
    void executePublish();
  };

  // Inline auth handlers
  const handleAuthLogin = async () => {
    if (!loginEmail || !loginPassword) {
      setAuthError('Please enter your email and password.');
      return;
    }
    setAuthLoading(true);
    setAuthError('');
    try {
      const res = await login({ email: loginEmail, password: loginPassword });
      if (res.success && res.data?.token) {
        const d = res.data;
        await authLogin(
          {
            id: d.id || d.customerId || '',
            firstName: d.firstName || '',
            lastName: d.lastName || '',
            email: d.email || loginEmail,
            phone: d.phone || '',
            customerId: d.customerId || d.id || '',
            customerType: d.customerType || 'Client',
          },
          d.token!,
        );
        await executePublish();
      } else {
        const unverifiedId = unverifiedLoginCustomerId(res.data);
        if (unverifiedId) {
          setOtpCustomerId(unverifiedId);
          setOtpEmail(loginEmail);
          setOtpPassword(loginPassword);
          void otpResend.resend(unverifiedId);
          setAuthStep('otp');
          setAuthError('');
        } else {
          setAuthError(res.data?.message || res.error || 'Invalid email or password.');
        }
      }
    } catch {
      setAuthError('Connection error. Please try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAuthSignup = async () => {
    if (!signupFirst || !signupLast || !signupEmail || !signupPhoneVal?.isValid || !signupPassword) {
      setAuthError('Please fill in all fields.');
      return;
    }
    setAuthLoading(true);
    setAuthError('');
    try {
      const res = await signup({
        firstName: signupFirst,
        lastName: signupLast,
        email: signupEmail,
        phone: signupPhoneVal?.digits ?? '',
        password: signupPassword,
        customerType: 'Client',
      });
      if (res.success && res.data) {
        setOtpCustomerId(res.data.customerId || '');
        setOtpEmail(signupEmail);
        setOtpPassword(signupPassword);
        otpResend.markSent();
        setAuthStep('otp');
        setAuthError('');
      } else {
        setAuthError(res.data?.message || res.error || 'Could not create account.');
      }
    } catch {
      setAuthError('Connection error.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAuthOtp = async (typed?: string) => {
    const code = typed ?? otpValue;
    if (authLoading || otpRefusal.locked) return;
    if (!code || code.length < 6) {
      setAuthError('Please enter the 6-digit verification code.');
      return;
    }
    setAuthLoading(true);
    setAuthError('');
    otpRefusal.clear();
    try {
      const res = await verifyOtp({ customerId: otpCustomerId, otp: code });
      if (res.success && res.data?.action === 1) {
        const loginRes = await login({ email: otpEmail, password: otpPassword });
        if (loginRes.success && loginRes.data?.token) {
          const d = loginRes.data;
          await authLogin(
            {
              id: d.id || d.customerId || '',
              firstName: d.firstName || signupFirst,
              lastName: d.lastName || signupLast,
              email: d.email || otpEmail,
              phone: d.phone || (signupPhoneVal?.digits ?? ''),
              customerId: d.customerId || '',
              customerType: d.customerType || 'Client',
            },
            d.token!,
          );
          await executePublish();
        } else {
          setAuthStep('login');
          setAuthError('Email verified! Please log in.');
        }
      } else {
        setOtpValue('');
        otpRefusal.record(res, 'Incorrect or expired code.');
      }
    } catch {
      setAuthError('Connection error.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleSuccess = async (tokenResponse: { access_token: string }) => {
    setGoogleLoading(true);
    setAuthError('');
    try {
      const infoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
      });
      if (!infoRes.ok) throw new Error();
      const info = await infoRes.json();
      const res = await googleAuth({
        accessToken: tokenResponse.access_token,
        email: info.email,
        firstName: info.given_name || '',
        lastName: info.family_name || '',
        customerType: 'Client',
      });
      if (res.success && res.data?.token) {
        const d = res.data;
        await authLogin(
          {
            id: d.id || d.customerId || '',
            firstName: d.firstName || info.given_name || '',
            lastName: d.lastName || info.family_name || '',
            email: d.email || info.email || '',
            phone: d.phone || '',
            customerId: d.customerId || d.id || '',
            customerType: d.customerType || 'Client',
          },
          d.token!,
        );
        await executePublish();
      } else {
        setAuthError(res.data?.message || 'Google sign-in failed.');
      }
    } catch {
      setAuthError('Google sign-in failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const googleLogin = useGoogleLogin({
    onSuccess: handleGoogleSuccess,
    onError: () => {
      setGoogleLoading(false);
      setAuthError('Google sign-in cancelled.');
    },
  });

  const validateStep1 = (): string | null => {
    if (!draft.eventTypeKey.trim()) return 'Choose what type of event you are planning.';
    if (!draft.date) return 'Choose the event date.';
    const today = isoDate(new Date());
    if (draft.date < today) return 'The event date has passed. Choose a future date.';
    if (draft.date === today) {
      const now = new Date();
      if (draft.startTime <= `${pad(now.getHours())}:${pad(now.getMinutes())}`) {
        return 'That start time has passed. Choose a later time.';
      }
    }
    if (!minutes) return 'Choose a start and end time.';
    if (!draft.city) return 'Choose the city.';
    if (!draft.venue.trim()) return 'Enter the venue or location so photographers know where to go.';
    return null;
  };

  const validateStep2 = (): string | null => {
    const hasDigital =
      (draft.coverageMode !== 'VIDEO' && draft.editedPhotos > 0) ||
      (draft.coverageMode !== 'PHOTOGRAPHY' && (draft.shortVideosQty > 0 || draft.longVideosQty > 0));
    const hasPrint = draft.photoBooksQty > 0 || draft.photoAlbumsQty > 0 || draft.wallPortraitsQty > 0;
    if (!hasDigital && !hasPrint && !draft.liveStream) {
      return 'Select at least one digital or print deliverable for your event.';
    }
    return null;
  };

  const validateStep3 = (): string | null => {
    const { min, max } = clientBudgetNumbers;
    if (max === undefined || max <= 0) {
      return 'Enter your maximum budget offer in RWF.';
    }
    if (min !== undefined && min > max) {
      return 'The minimum offer cannot be higher than the maximum offer.';
    }
    return null;
  };

  const pricesRef = useRef<Promise<AnalyzedPhotographerPackage[]> | null>(null);
  useEffect(() => {
    if (isOpen && step === 2 && !pricesRef.current) pricesRef.current = fetchAllPlatformPackagesForPricing(clientCurrency);
  }, [isOpen, step, clientCurrency]);

  const goNext = async () => {
    setErrorMsg(null);
    if (step === 1) {
      const err = validateStep1();
      if (err) return setErrorMsg(err);
      if (!confirmYear(draft.date)) return;
      setStep(2);
    } else if (step === 2) {
      const err = validateStep2();
      if (err) return setErrorMsg(err);
      setStep(3);
    } else if (step === 3) {
      const err = validateStep3();
      if (err) return setErrorMsg(err);
      setAnalyzingPackagesPreloader(true);
      try {
        // Asked for since the second question, so it is mostly there already. A slow line gets the price guide after ten seconds.
        const prices = pricesRef.current ?? fetchAllPlatformPackagesForPricing(clientCurrency);
        pricesRef.current = null;
        setPlatformPackages(await Promise.race([prices, new Promise<AnalyzedPhotographerPackage[]>((resolve) => setTimeout(() => resolve([]), 10_000))]));
      } finally {
        setAnalyzingPackagesPreloader(false);
      }
      setStep(4);
    } else if (step === 4) {
      setStep(5);
    }
  };

  const goBack = () => {
    setErrorMsg(null);
    if (step === 'auth') setStep(5);
    else if (step === 'session') {
      if (initialStep === 'select') setStep('select');
      else onClose();
    } else if (step === 1) setStep('session');
    else if (step === 2) setStep(1);
    else if (step === 3) setStep(2);
    else if (step === 4) setStep(3);
    else if (step === 5) setStep(4);
  };

  /** Goes on with what was saved, or throws it away and begins again. */
  const resumeDraft = () => {
    if (!resumePromptDraft) return;
    createdEventIdRef.current = resumePromptDraft.id;
    setDraft(resumePromptDraft.draft);
    setStep(resumePromptDraft.step);
    setResumePromptDraft(null);
  };
  const discardDraft = async () => {
    if (!resumePromptDraft) return;
    setDiscardingDraft(true);
    await deleteHybridDraft(resumePromptDraft.id).catch(() => {});
    createdEventIdRef.current = null;
    setDraft({ ...DEFAULT_OFFER_DRAFT, date: isoDate(nextWeekday(6, 1)) });
    setResumePromptDraft(null);
    setDiscardingDraft(false);
  };

  const redirectToDashboardCandidates = (eventId: string, directToDetail = true) => {
    const dashboardUrl = (process.env.NEXT_PUBLIC_DASHBOARD_URL || 'https://dashboard.connekyt.com').replace(/\/$/, '');
    const rawRole = (user?.customerType || 'client').trim().toLowerCase().replace(/_/g, '-');
    const userRole =
      rawRole === 'photographer' || rawRole === 'videographer'
        ? 'photographer'
        : rawRole === 'event-coordinator' || rawRole === 'eventcoordinator' || rawRole === 'coordinator' || rawRole === 'ec'
          ? 'event-coordinator'
          : 'client';
    const targetUrl = directToDetail
      ? `${dashboardUrl}/user/${userRole}/events/${encodeURIComponent(eventId)}?candidates=1`
      : `${dashboardUrl}/user/${userRole}/events?candidates=${encodeURIComponent(eventId)}`;
    window.location.href = targetUrl;
  };

  const activeStepNum: 1 | 2 | 3 | 4 | 5 =
    step === 1 || step === 2 || step === 3 || step === 4 || step === 5 ? step : 5;


  return {
    analyzingPackagesPreloader, authError, authLoading, authStep, budgetRangePresets, cityInfo, clientBudgetNumbers, clientCurrency, clientEstimatedPricing, deliveryAddrFocused, deliveryAddrSearchResults, discardDraft, discardingDraft, draft, effectiveBudget, errorMsg, estimatedPricing, eventType, generatedEventTitle, goBack, goNext, googleLoading, googleLogin, handleAuthLogin, handleAuthOtp, handleAuthSignup, handlePublishClick, isAuthenticated, loadingDeliveryGoogle, loadingVenueGoogle, loginEmail, loginPassword, minutes, options, optionsError, otpCustomerId, otpEmail, otpPassword, otpRefusal, otpResend, otpValue, packageAnalysis, preview, previewLoading, redirectToDashboardCandidates, result, resumeDraft, resumePromptDraft, savingDraft, setAuthError, setAuthLoading, setAuthStep, setDeliveryAddrFocused, setErrorMsg, setGoogleLoading, setLoginEmail, setLoginPassword, setOptionsError, setOtpCustomerId, setOtpEmail, setOtpPassword, setOtpValue, setShowLoginPassword, setShowOtherEventTypes, setShowSignupPassword, setSignupEmail, setSignupFirst, setSignupLast, setSignupPassword, setSignupPhoneVal, setStep, setVenueFocused, showLoginPassword, showOtherEventTypes, showSignupPassword, signupEmail, signupFirst, signupLast, signupPassword, signupPhoneVal, slots, step, submitting, updateDraft, user, venueFocused, venueSearchResults,
  };
}
export type OfferLogic = ReturnType<typeof useOffer>;
