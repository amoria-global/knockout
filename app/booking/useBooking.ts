'use client';

import { inTurn } from '../user/photographers/turn';
import { displayName } from '@/lib/utils/publicName';
import { focusWishInvitesField } from '../components/wishes/WishInvitesField';
import { wishInvitesError } from '@/lib/wishes/wishInvites';
import React, { useState, useEffect, useReducer, useCallback, useRef } from 'react';
import { confirmYear } from '../../lib/farFutureDate';
import { type CurrencyCode, useLiveRates } from '../components/PaymentCurrencyPreview';
import { canConvert } from '@/lib/payments/displayRates';
import { useAuth } from '../providers/AuthProvider';
import { useGoogleLogin } from '@/app/providers/useGoogleLogin';
import {
  getPhotographers,
  getPhotographerById,
  getCurrencies,
  getEventTypes,
  getBookedDates,
  type Photographer,
  type Currency,
  type EventType,
  type BookedDate,
} from '@/lib/APIs/public';
import { getPublicPhotographerPackages, type PublicPackage } from '@/lib/APIs/packages/get-packages/route';
import { sendCustomPackageRequest } from '@/lib/APIs/messages/custom-package-request/route';
import { createEvent, type CreateEventResponse } from '@/lib/APIs/events/create-event/route';
import { revokeUnpaidOutcome } from '@/lib/APIs/events/revoke-unpaid/route';
import { afterPayment } from './afterPayment';
import { forget, keep, kept } from './kept';
import type { PhoneValue } from '../components/phone/InternationalPhoneInput';
import { login } from '@/lib/APIs/auth/login/route';
import { signup } from '@/lib/APIs/auth/signup/route';
import { verifyOtp } from '@/lib/APIs/auth/verify-otp/route';
import { unverifiedLoginCustomerId } from '@/lib/auth/otp-resend';
import { useOtpResend } from '@/lib/auth/useOtpResend';
import { useOtpRefusal } from '@/lib/auth/useOtpRefusal';
import { googleAuth } from '@/lib/APIs/auth/google/route';
import { saveDraft, loadDraft, clearDraft, type BookingDraft } from '@/lib/utils/bookingDraft';
import { useLocationSearch } from '@/lib/hybrid/locationSearch';
import { getPackageEffectivePrices, type EffectivePrice } from '@/lib/geoPricing';

/**
 * Everything the direct booking knows and does: the dates a photographer is taken, the prices for the visitor's country, extras, the
 * payment plan, signing in, creating the booking, paying for it and taking it back when nobody paid. It draws nothing; Booking.tsx does.
 * The rules about money are in docs/PAYMENTS.md.
 */

interface QuickBrief {
  eventDate: string;
  eventLocation: string;
  budgetMin: number;
  budgetMax: number;
  inclusivityPrefs: string[];
}

interface EventDetails {
  title: string;
  description: string;
  eventType: string;
  startTime: string;
  endTime: string;
  guestCount: number | null;
  notes: string;
  // Coordinator-specific fields
  organizer: string;
  tags: string[];
  groupDiscount: number;
  venueName: string;
  /** Per-viewer stream fee the coordinator charges (0 / undefined = free). */
  streamFee?: number;
  /** Currency id for the stream fee (must reference a row in currencies). */
  streamFeeCurrencyId?: string;
  /** Wish invites: chosen by the host in the form, required. */
  allowWishInvites?: boolean;
}

interface MilestoneConfig {
  option: 'full' | 'half' | 'seventy';
  milestones: { label: string; percentage: number; amount: number }[];
}

interface WizardState {
  currentSlide: number;
  // 'OUTDOOR' = the existing event flow (photographer travels to the client).
  // 'STUDIO' = indoor session at the photographer's studio, priced from their
  // studio rate. Defaults OUTDOOR so every existing path is unchanged.
  serviceType: 'OUTDOOR' | 'STUDIO';
  quickBrief: QuickBrief | null;
  selectedPhotographerId: string | null;
  selectedPackageId: string | null;
  paymentMilestone: MilestoneConfig | null;
  eventDetails: EventDetails | null;
  isSubmitting: boolean;
  showAuthInline: boolean;
  showPhotographerPreview: string | null;
  bookingSuccess: boolean;
  createdEventId: string | null;
  // When true, renders the availability gate instead of the current slide.
  // Becomes true right after a photographer is selected, and is flipped
  // off again once the user picks a free event date and clicks Continue.
  showAvailabilityGate: boolean;
}

type WizardAction =
  | { type: 'SET_SLIDE'; slide: number }
  | { type: 'SET_SERVICE_TYPE'; value: 'OUTDOOR' | 'STUDIO' }
  | { type: 'SET_QUICK_BRIEF'; data: QuickBrief }
  | { type: 'SET_SELECTED_PHOTOGRAPHER'; id: string }
  | { type: 'SET_SELECTED_PACKAGE'; id: string }
  | { type: 'SET_PAYMENT_MILESTONE'; data: MilestoneConfig }
  | { type: 'SET_EVENT_DETAILS'; data: EventDetails }
  | { type: 'SET_SUBMITTING'; value: boolean }
  | { type: 'SET_PLACE'; value: string }
  | { type: 'SHOW_AUTH'; value: boolean }
  | { type: 'SHOW_PREVIEW'; id: string | null }
  | { type: 'SET_SUCCESS'; eventId?: string }
  | { type: 'RESTORE_DRAFT'; draft: BookingDraft }
  | { type: 'SHOW_AVAILABILITY_GATE'; id: string }
  | { type: 'CONFIRM_AVAILABILITY' }
  | { type: 'RESET' };

const initialState: WizardState = {
  currentSlide: 0,
  serviceType: 'OUTDOOR',
  quickBrief: null,
  selectedPhotographerId: null,
  selectedPackageId: null,
  paymentMilestone: null,
  eventDetails: null,
  isSubmitting: false,
  showAuthInline: false,
  showPhotographerPreview: null,
  bookingSuccess: false,
  createdEventId: null,
  showAvailabilityGate: false,
};

function wizardReducer(state: WizardState, action: WizardAction): WizardState {
  switch (action.type) {
    case 'SET_SLIDE': return { ...state, currentSlide: action.slide };
    // Switching service type clears any package pick. studio has no packages
    // and a stale outdoor package must never leak into a studio booking.
    case 'SET_SERVICE_TYPE': return { ...state, serviceType: action.value, selectedPackageId: null };
    case 'SET_QUICK_BRIEF': return { ...state, quickBrief: action.data, currentSlide: 1 };
    // Whoever was chosen from the people who are free on a day that has been told is not asked for the day again. A package belongs to
    // its photographer, so it goes when somebody else is chosen.
    case 'SET_SELECTED_PHOTOGRAPHER': return { ...state, selectedPhotographerId: action.id, selectedPackageId: action.id === state.selectedPhotographerId ? state.selectedPackageId : null, ...(state.quickBrief?.eventDate ? { showAvailabilityGate: false, currentSlide: 2 } : { showAvailabilityGate: true }) };
    case 'SET_PLACE': return state.quickBrief ? { ...state, quickBrief: { ...state.quickBrief, eventLocation: action.value } } : state;
    case 'SHOW_AVAILABILITY_GATE': return { ...state, selectedPhotographerId: action.id, showAvailabilityGate: true };
    case 'CONFIRM_AVAILABILITY': return { ...state, showAvailabilityGate: false, currentSlide: state.currentSlide > 2 ? state.currentSlide : state.selectedPackageId ? 4 : 2 };
    // Just stores the selection - advancing to the Milestone slide happens on explicit Continue.
    case 'SET_SELECTED_PACKAGE': return { ...state, selectedPackageId: action.id };
    case 'SET_PAYMENT_MILESTONE': return { ...state, paymentMilestone: action.data };
    case 'SET_EVENT_DETAILS': return { ...state, eventDetails: action.data, currentSlide: 3 };
    case 'SET_SUBMITTING': return { ...state, isSubmitting: action.value };
    case 'SHOW_AUTH': return { ...state, showAuthInline: action.value };
    case 'SHOW_PREVIEW': return { ...state, showPhotographerPreview: action.id };
    case 'SET_SUCCESS': return { ...state, bookingSuccess: true, isSubmitting: false, createdEventId: action.eventId || null };
    case 'RESTORE_DRAFT': return {
      ...state,
      // The overview needs an event to show.
      currentSlide: action.draft.currentSlide === 3 && !action.draft.eventDetails ? 4 : action.draft.currentSlide,
      quickBrief: action.draft.quickBrief,
      selectedPhotographerId: action.draft.selectedPhotographerId,
      selectedPackageId: action.draft.selectedPackageId,
      paymentMilestone: action.draft.paymentMilestone,
      eventDetails: action.draft.eventDetails,
    };
    case 'RESET': return initialState;
    default: return state;
  }
}

// Helper: find a blocked entry matching a "YYYY-MM-DD" date
export function findDateConflict(dateStr: string, bookedDates: BookedDate[]): BookedDate | null {
  if (!dateStr) return null;
  return bookedDates.find(b => b.date === dateStr) || null;
}

// Helper: human-readable reason for a blocked date. There's only one kind
// of block now - the photographer is fully booked (client bookings reached
// their per-day capacity) or has marked the day unavailable themselves.
function describeConflict(b: BookedDate): string {
  return `The photographer is fully booked on ${b.date}.`;
}

export type EventField = 'day' | 'title' | 'start' | 'place' | 'organizer';

export function useBooking({ isOpen, onClose, preselectedPhotographerId, preselectedPackageId, day }: { isOpen: boolean; onClose: () => void; preselectedPhotographerId?: string; preselectedPackageId?: string; day?: string }) {
  const { isAuthenticated, login: authLogin, user } = useAuth();
  const [state, dispatch] = useReducer(wizardReducer, initialState);
  const draftSavedRef = useRef(false);

  // ── Data state ──
  const [photographers, setPhotographers] = useState<Photographer[]>([]);
  const [photographersLoading, setPhotographersLoading] = useState(false);
  // The packages as the photographer lists them (base prices).
  const [rawPackages, setPackages] = useState<PublicPackage[]>([]);
  // A booker is CHARGED the price for their country, so the wizard lists that price, not the base one: the package step,
  // the totals and the proof then match what the booking charges. A package with no answer keeps its base price.
  const [geoPkgPrices, setGeoPkgPrices] = useState<Record<string, EffectivePrice>>({});
  useEffect(() => {
    const ids = rawPackages.map((pkg) => pkg.id).filter(Boolean);
    if (ids.length === 0) return;
    let cancelled = false;
    getPackageEffectivePrices(ids).then((m) => {
      if (!cancelled) setGeoPkgPrices((prev) => ({ ...prev, ...m }));
    });
    return () => {
      cancelled = true;
    };
  }, [rawPackages]);
  const packages = React.useMemo(
    () =>
      rawPackages.map((pkg) => {
        const e = geoPkgPrices[pkg.id];
        if (!e || e.price == null || !e.currencyAbbreviation) return pkg;
        return {
          ...pkg,
          price: e.price,
          currencyAbbreviation: e.currencyAbbreviation,
          currencySymbol: e.currencySymbol ?? pkg.currencySymbol,
          currencyId: e.currencyId ?? pkg.currencyId,
        };
      }),
    [rawPackages, geoPkgPrices],
  );
  const [packagesLoading, setPackagesLoading] = useState(false);
  // Something that did not arrive is not the same as something that does not exist: say which one it is, and let people try again.
  const [packagesLost, setPackagesLost] = useState(false);
  const [peopleLost, setPeopleLost] = useState(false);
  const [tries, setTries] = useState(0);
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [eventTypes, setEventTypes] = useState<EventType[]>([]);
  const [selectedPhotoBookedDates, setSelectedPhotoBookedDates] = useState<BookedDate[]>([]);
  const [selectedPhotographer, setSelectedPhotographer] = useState<Photographer | null>(null);
  const [submitError, setSubmitError] = useState('');

  // ── Slide 1 local state ──
  const [briefDate, setBriefDate] = useState('');
  const [briefLocation, setBriefLocation] = useState('');
  const [briefBudgetMin, setBriefBudgetMin] = useState<number>(0);
  // 0 = "no max specified" - the photographer filter treats it as Infinity
  // (see line ~967). Showing 0 as empty in the input lets the placeholder
  // appear naturally and lets users type their own preferred max.
  const [briefBudgetMax, setBriefBudgetMax] = useState<number>(0);
  const [briefPrefs, setBriefPrefs] = useState<string[]>([]);
  const [briefCurrency, setBriefCurrency] = useState('RWF');
  const [briefError, setBriefError] = useState('');

  // ── Slide 3 extras ──
  const [extraPhotos, setExtraPhotos] = useState(0);
  const [extraVideos, setExtraVideos] = useState(0);

  // Custom-package form (the negotiation path that lives below the
  // pre-defined Gold/Diamond/etc. cards). Form values stay in local state -
  // they don't go into the wizard reducer because the custom flow short-
  // circuits the rest of the wizard and exits straight to the dashboard
  // inbox, so the values never need to be persisted as part of a booking
  // draft.
  const [customOpen, setCustomOpen] = useState(false);
  const [customPrice, setCustomPrice] = useState<number>(0);
  const [customPhotos, setCustomPhotos] = useState<number>(0);
  const [customVideos, setCustomVideos] = useState<number>(0);
  const [customNotes, setCustomNotes] = useState<string>('');
  const [customSubmitting, setCustomSubmitting] = useState(false);
  const [customError, setCustomError] = useState<string>('');
  // When the client clicks "Start negotiation" while signed out, we set
  // this so the wizard knows to fire the request automatically after they
  // finish the inline auth flow instead of making them click the button
  // again.
  const [customPendingAfterAuth, setCustomPendingAfterAuth] = useState(false);

  // ── Slide 4 milestone ──
  const [milestoneOption, setMilestoneOption] = useState<'full' | 'half' | 'seventy'>('half');

  // ── Slide 5 local state ──
  const [evtDate, setEvtDate] = useState('');
  const [evtLocation, setEvtLocation] = useState('');
  const [evtTitle, setEvtTitle] = useState('');
  const [evtDescription, setEvtDescription] = useState('');
  const [evtType, setEvtType] = useState('');
  const [evtStartTime, setEvtStartTime] = useState('');
  const [evtEndTime, setEvtEndTime] = useState('');
  const [evtGuests, setEvtGuests] = useState<number | ''>('');
  const [evtNotes, setEvtNotes] = useState('');
  const [evtWishInvites, setEvtWishInvites] = useState<boolean | null>(null);
  const [evtWishInvitesErr, setEvtWishInvitesErr] = useState<string | null>(null);
  const [evtError, setEvtError] = useState('');
  // Coordinator-specific fields
  const [evtOrganizer, setEvtOrganizer] = useState('');
  const [evtTags, setEvtTags] = useState<string[]>([]);
  const [evtTagInput, setEvtTagInput] = useState('');
  const [evtGroupDiscount, setEvtGroupDiscount] = useState<number | ''>('');
  const [evtVenueName, setEvtVenueName] = useState('');
  // Stream-fee per viewer that the coordinator charges; empty = free.
  // Currency defaults to RWF; set from the currencies catalog when loaded.
  const [evtStreamFee, setEvtStreamFee] = useState<number | ''>('');
  const [evtStreamFeeCurrencyId, setEvtStreamFeeCurrencyId] = useState<string>('');

  // ── Payment modal state ──
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentDeclarationId, setPaymentDeclarationId] = useState<string | null>(null);
  const [paymentAmountValue, setPaymentAmountValue] = useState<number>(0);
  const [paymentCurrencyCode, setPaymentCurrencyCode] = useState<string>('RWF');
  const [paymentCurrencyId, setPaymentCurrencyId] = useState<string>('');
  // Display-only currency for the Payment Plan step. Controlled by the
  // PaymentCurrencyPreview panel's selector - picking a new currency there
  // re-renders every amount on this step (total + milestone breakdowns +
  // the per-option previews). Submit still uses paymentCurrencyCode.
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode | ''>('');
  const { format: formatLive, convert, rates } = useLiveRates();
  const [paymentEventId, setPaymentEventId] = useState<string | null>(null);
  const [isRevoking, setIsRevoking] = useState(false);

  // Detect if user is a coordinator
  const isCoordinator = user?.customerType?.toLowerCase().includes('coordinator') || false;

  // ── Availability Gate state ──
  const [gateDate, setGateDate] = useState('');
  const [gateCalendarMonth, setGateCalendarMonth] = useState<{ year: number; month: number }>(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  // Seed gate date from Quick Brief date (non-preselected flow) whenever the gate opens.
  useEffect(() => {
    if (state.showAvailabilityGate) {
      const from = briefDate || day || '';
      setGateDate(from);
      if (from) {
        const [yr, mo] = from.split('-').map(Number);
        if (!isNaN(yr) && !isNaN(mo)) setGateCalendarMonth({ year: yr, month: mo - 1 });
      }
    }
  }, [state.showAvailabilityGate, briefDate, day]);

  const gateDateConflict = findDateConflict(gateDate, selectedPhotoBookedDates);
  const gateDateIsPast = (() => {
    if (!gateDate) return false;
    const [yr, mo, da] = gateDate.split('-').map(Number);
    const sel = new Date(yr, mo - 1, da);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return sel < today;
  })();
  const gateCanProceed = !!gateDate && !gateDateConflict && !gateDateIsPast;

  // A date the person has already confirmed in this booking is not asked about again on the next slide.
  const confirmedYears = useRef<Set<string>>(new Set());
  const yearOk = (ymd: string) => {
    if (confirmedYears.current.has(ymd)) return true;
    if (!confirmYear(ymd)) return false;
    confirmedYears.current.add(ymd);
    return true;
  };

  const confirmAvailability = () => {
    if (!gateCanProceed) return;
    if (!yearOk(gateDate)) return;
    // Mirror the picked date into both Quick-Brief and Event-Details date fields so every
    // downstream slide reuses it automatically without asking the user again.
    setBriefDate(gateDate);
    setEvtDate(gateDate);
    if (state.quickBrief) {
      const slide = state.currentSlide;
      dispatch({ type: 'SET_QUICK_BRIEF', data: { ...state.quickBrief, eventDate: gateDate } });
      dispatch({ type: 'SET_SLIDE', slide }); // changing the day does not send anybody back to the start
    }
    dispatch({ type: 'CONFIRM_AVAILABILITY' });
  };

  // Human-readable bits for the gate UI
  const photographerDisplayName = (() => {
    const p = selectedPhotographer;
    if (!p) return 'this photographer';
    return displayName(p) || 'this photographer';
  })();
  const photographerAvatar = selectedPhotographer?.profilePicture || null;
  const gateDateLabel = gateDate && !gateDateConflict && !gateDateIsPast
    ? (() => {
        const [yr, mo, da] = gateDate.split('-').map(Number);
        return new Date(yr, mo - 1, da).toLocaleDateString('en-US', {
          weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
        });
      })()
    : '';

  // ── Auth inline state ──
  const [authStep, setAuthStep] = useState<'login' | 'signup' | 'otp'>('login');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [signupFirst, setSignupFirst] = useState('');
  const [signupLast, setSignupLast] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPhoneVal, setSignupPhoneVal] = useState<PhoneValue | null>(null);
  const [signupPassword, setSignupPassword] = useState('');
  const [otpCustomerId, setOtpCustomerId] = useState('');
  const [otpValue, setOtpValue] = useState('');
  // The address and password the pending code belongs to. Signup and an
  // unverified login both land on the OTP step, so the step and the
  // post-verify auto-login must not assume the signup fields were used.
  const [otpEmail, setOtpEmail] = useState('');
  const [otpPassword, setOtpPassword] = useState('');
  const otpResend = useOtpResend();
  const otpRefusal = useOtpRefusal();
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [briefLocFocused, setBriefLocFocused] = useState(false);
  const [venueLocFocused, setVenueLocFocused] = useState(false);
  const { results: briefLocSuggestions, loadingGoogle: loadingBriefLocGoogle } = useLocationSearch(
    briefLocation,
    'Kigali',
    isOpen && state.currentSlide === 0 && briefLocFocused,
  );
  const { results: venueLocSuggestions, loadingGoogle: loadingVenueLocGoogle } = useLocationSearch(
    state.quickBrief ? state.quickBrief.eventLocation : evtLocation,
    'Kigali',
    isOpen && state.currentSlide === 4 && venueLocFocused,
  );

  // ── Fetch currencies + event types on mount ──
  useEffect(() => {
    if (!isOpen) return;
    getCurrencies().then(r => {
      if (r.success && Array.isArray(r.data)) {
        setCurrencies(r.data);
        // Default the stream-fee currency to RWF (or first listed) so
        // submitting without explicitly opening the select still ships
        // a valid currency id with the booking. Otherwise the event
        // ends up with NULL stream_fee_currency_id even when the
        // coordinator clearly wanted to charge for the stream.
        if (!evtStreamFeeCurrencyId) {
          const rwf = r.data.find(c => (c.code || '').toUpperCase() === 'RWF');
          setEvtStreamFeeCurrencyId(rwf?.id || r.data[0]?.id || '');
        }
      }
    }).catch(() => {});
    getEventTypes().then(r => { if (r.success && Array.isArray(r.data)) setEventTypes(r.data); }).catch(() => {});
  }, [isOpen, evtStreamFeeCurrencyId]);

  // ── Draft restoration ──
  useEffect(() => {
    if (!isOpen) return;
    if (preselectedPhotographerId) {
      // The photographer is known, so it begins with the day. What was filled in for them in this tab is still there.
      dispatch({ type: 'SET_SELECTED_PHOTOGRAPHER', id: preselectedPhotographerId });
      const k = kept(preselectedPhotographerId);
      if (preselectedPackageId || k?.packageId) dispatch({ type: 'SET_SELECTED_PACKAGE', id: preselectedPackageId || k!.packageId });
      if (k) {
        setWasKept(!!k.title);
        if (k.date) setBriefDate(k.date);
        if (!preselectedPackageId || preselectedPackageId === k.packageId) { setExtraPhotos(k.photos); setExtraVideos(k.videos); }
        setEvtTitle(k.title); setEvtType(k.kind); setEvtEndTime(k.end); setEvtVenueName(k.venue); setEvtGuests(k.guests); setEvtDescription(k.words); setEvtWishInvites(k.wishes ?? null); setMilestoneOption(k.plan);
      }
      return;
    }
    loadDraft().then(draft => {
      if (draft) {
        dispatch({ type: 'RESTORE_DRAFT', draft });
        // Restore local form state from draft
        if (draft.quickBrief) {
          setBriefDate(draft.quickBrief.eventDate);
          setBriefLocation(draft.quickBrief.eventLocation);
          setBriefBudgetMin(draft.quickBrief.budgetMin);
          setBriefBudgetMax(draft.quickBrief.budgetMax);
          setBriefPrefs(draft.quickBrief.inclusivityPrefs);
        }
        if (draft.eventDetails) {
          setEvtTitle(draft.eventDetails.title);
          setEvtDescription(draft.eventDetails.description);
          setEvtType(draft.eventDetails.eventType);
          setEvtStartTime(draft.eventDetails.startTime);
          setEvtEndTime(draft.eventDetails.endTime);
          setEvtGuests(draft.eventDetails.guestCount ?? '');
          setEvtNotes(draft.eventDetails.notes);
          // Coordinator fields
          if (draft.eventDetails.organizer) setEvtOrganizer(draft.eventDetails.organizer);
          if (draft.eventDetails.tags) setEvtTags(draft.eventDetails.tags);
          if (draft.eventDetails.groupDiscount) setEvtGroupDiscount(draft.eventDetails.groupDiscount);
          if (draft.eventDetails.venueName) setEvtVenueName(draft.eventDetails.venueName);
        }
        if (draft.paymentMilestone) {
          const opt = draft.paymentMilestone.option as string;
          // Old drafts may carry the deprecated 'thirty' key (30/70 split,
          // since replaced by 70/30 'seventy'). Normalize to the default
          // 'half' rather than crash on an unknown value.
          if (opt === 'full' || opt === 'half' || opt === 'seventy') {
            setMilestoneOption(opt);
          } else {
            setMilestoneOption('half');
          }
        }
      }
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // What has been filled in for a photographer chosen beforehand stays in this tab until the booking is made.
  const [wasKept, setWasKept] = useState(false);
  useEffect(() => {
    if (!isOpen || !preselectedPhotographerId || state.bookingSuccess || state.selectedPhotographerId !== preselectedPhotographerId) return;
    if (!state.selectedPackageId && !evtTitle && !gateDate) return;
    keep(preselectedPhotographerId, { date: gateDate || briefDate, packageId: state.selectedPackageId ?? '', photos: extraPhotos, videos: extraVideos, title: evtTitle, kind: evtType, start: evtStartTime, end: evtEndTime, place: evtLocation, venue: evtVenueName, guests: evtGuests, words: evtDescription, wishes: evtWishInvites, plan: milestoneOption });
  }, [isOpen, preselectedPhotographerId, state.bookingSuccess, state.selectedPhotographerId, state.selectedPackageId, gateDate, briefDate, extraPhotos, extraVideos, evtTitle, evtType, evtStartTime, evtEndTime, evtLocation, evtVenueName, evtGuests, evtDescription, evtWishInvites, milestoneOption]);
  const startAgain = () => {
    if (preselectedPhotographerId) forget(preselectedPhotographerId);
    setWasKept(false); setBriefDate(''); setGateDate(''); setExtraPhotos(0); setExtraVideos(0); setEvtTitle(''); setEvtType(''); setEvtStartTime(''); setEvtEndTime(''); setEvtVenueName(''); setEvtGuests(''); setEvtDescription(''); setEvtWishInvites(null); setMilestoneOption('half');
    dispatch({ type: 'SET_SELECTED_PACKAGE', id: '' });
  };

  // ── Auto-fill defaults when preselected photographer (Quick Brief skipped) ──
  useEffect(() => {
    if (!isOpen || !preselectedPhotographerId) return;
    // Set default event date to 7 days from today
    const defaultDate = new Date();
    defaultDate.setDate(defaultDate.getDate() + 7);
    const dateStr = defaultDate.toISOString().split('T')[0];
    setEvtDate(dateStr);
    const k = kept(preselectedPhotographerId);
    setEvtStartTime(k?.start ?? '');
    if (k?.place) setEvtLocation(k.place);
    // Fetch photographer info to auto-fill location
    getPhotographerById(preselectedPhotographerId).then(res => {
      if (res.success && res.data) {
        const raw = res.data as unknown as Record<string, unknown>;
        const pData = (raw?.data ? raw.data : res.data) as Photographer;
        if (pData.city) setEvtLocation((v) => v || pData.city!);
      }
    }).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, preselectedPhotographerId]);

  // ── Fetch packages when photographer selected ──
  useEffect(() => {
    if (!state.selectedPhotographerId) return;
    let on = true;
    const id = state.selectedPhotographerId;
    setPackagesLoading(true);
    setPackagesLost(false);
    setPackages([]);
    const load = async () => {
      const first = await getPublicPhotographerPackages(id).catch(() => null);
      return first?.success || !on ? first : new Promise<void>((go) => setTimeout(go, 1500)).then(() => getPublicPhotographerPackages(id));
    };
    load().then(res => {
      if (!on) return;
      if (!res?.success) { setPackagesLost(true); return; }
      if (res.success && res.data) {
        const raw = res.data as unknown;
        const pkgs = Array.isArray(raw) ? raw : (raw as Record<string, unknown>)?.data
          ? ((raw as Record<string, unknown>).data as PublicPackage[]) : [];
        setPackages((pkgs as PublicPackage[]).filter(p => p.isActive));
      }
    }).catch(() => { if (on) setPackagesLost(true); }).finally(() => { if (on) setPackagesLoading(false); });
    return () => { on = false; };
  }, [state.selectedPhotographerId, tries]);

  // ── Fetch booked dates for the selected photographer (1 year ahead) ──
  useEffect(() => {
    if (!state.selectedPhotographerId) { setSelectedPhotoBookedDates([]); return; }
    const today = new Date();
    const future = new Date(today);
    future.setDate(future.getDate() + 365);
    const fmt = (d: Date) => d.toISOString().slice(0, 10);
    getBookedDates({ photographerId: state.selectedPhotographerId, from: fmt(today), to: fmt(future) })
      .then(res => {
        if (res.success) setSelectedPhotoBookedDates(Array.isArray(res.data) ? res.data : []);
      }).catch(() => {});
  }, [state.selectedPhotographerId]);

  // ── Resolve the selected photographer's profile so the gate can show name/avatar ──
  useEffect(() => {
    if (!state.selectedPhotographerId) { setSelectedPhotographer(null); return; }
    setSelectedPhotographer(null);
    getPhotographerById(state.selectedPhotographerId).then(res => {
      if (res.success && res.data) {
        const raw = res.data as unknown as Record<string, unknown>;
        setSelectedPhotographer((raw?.data ? raw.data : res.data) as Photographer);
      }
    }).catch(() => {});
  }, [state.selectedPhotographerId, photographers, tries]);

  // ── Persist draft on slide change or close ──
  const persistDraft = useCallback(() => {
    const draft: BookingDraft = {
      currentSlide: state.currentSlide,
      quickBrief: state.quickBrief,
      selectedPhotographerId: state.selectedPhotographerId,
      selectedPackageId: state.selectedPackageId,
      paymentMilestone: state.paymentMilestone,
      eventDetails: state.eventDetails,
      updatedAt: Date.now(),
    };
    saveDraft(draft);
  }, [state]);

  const handleClose = () => {
    if (!state.bookingSuccess) persistDraft();
    onClose();
  };

  // ── Service-type filtered packages ──
  // The wizard fetches ALL of the photographer's active packages (outdoor +
  // studio) in one call. Filter to the bucket matching the current mode so
  // outdoor users only see event packages and studio users only see studio
  // session packages. Pre-migration rows with no serviceType default to
  // OUTDOOR so historical packages keep appearing under the outdoor flow.
  const isStudio = state.serviceType === 'STUDIO';
  const visiblePackages = packages.filter(p =>
    isStudio ? p.serviceType === 'STUDIO' : (p.serviceType ?? 'OUTDOOR') !== 'STUDIO'
  );

  // ── Selected package data helper ──
  const selectedPkg = visiblePackages.find(p => p.id === state.selectedPackageId);
  const pkgBasePrice = selectedPkg?.price || 0;
  const extraPhotoPrice = selectedPkg?.extraPhotoPrice || 0;
  const extraVideoPrice = selectedPkg?.extraVideoPrice || 0;
  const totalPrice = pkgBasePrice + (extraPhotos * extraPhotoPrice) + (extraVideos * extraVideoPrice);
  const currencySymbol = selectedPkg?.currencySymbol || selectedPkg?.currencyAbbreviation || 'RWF';

  // Indoor sessions used to be rate-calculated (price/photo + price/video +
  // base fee); they are now package-based and ride the same `totalPrice` /
  // `currencySymbol` as outdoor. kept as `effectiveTotal`/`effectiveCurrency`
  // aliases so the rest of the wizard (payment plan / submit) didn't need
  // to be touched.
  const effectiveTotal = totalPrice;
  const effectiveCurrency = currencySymbol;

  // The plan is in the currency of the package. It used to be read as Rwandan francs whatever the package said, so a package of
  // 100 dollars was shown as 100 francs until the payment window opened.
  const packageCurrency = (selectedPkg?.currencyAbbreviation || 'RWF').toUpperCase() as CurrencyCode;
  const fmtLive = (val: number) => formatLive(val, packageCurrency, displayCurrency || packageCurrency);

  // ── Milestone computation ──
  const computeMilestones = (opt: 'full' | 'half' | 'seventy'): MilestoneConfig => {
    const splits: Record<string, { label: string; pct: number }[]> = {
      full: [{ label: 'Full payment upfront', pct: 100 }],
      half: [{ label: 'Deposit (50%)', pct: 50 }, { label: 'Balance before event date (50%)', pct: 50 }],
      seventy: [{ label: 'Deposit (70%)', pct: 70 }, { label: 'Balance before event date (30%)', pct: 30 }],
    };
    return {
      option: opt,
      milestones: splits[opt].map(s => ({ label: s.label, percentage: s.pct, amount: Math.round(effectiveTotal * s.pct / 100) })),
    };
  };

  // ─── SLIDE 1: Quick Brief ───

  const handleBriefNext = () => {
    if (!briefDate) { setBriefError('Please select an event date'); return; }
    if (!yearOk(briefDate)) return;
    // Studio sessions happen at the photographer's own studio, so the client
    // doesn't supply a location. it's resolved from the photographer's
    // studio address on the backend.
    if (!isStudio && !briefLocation.trim()) { setBriefError('Please enter event location'); return; }
    setBriefError('');
    const brief: QuickBrief = {
      eventDate: briefDate, eventLocation: briefLocation.trim(),
      budgetMin: briefBudgetMin, budgetMax: briefBudgetMax,
      inclusivityPrefs: briefPrefs,
    };
    dispatch({ type: 'SET_QUICK_BRIEF', data: brief });
    // Fetch matching photographers. for studio, only those who opted in.
    setPhotographersLoading(true);
    setPeopleLost(false);
    const ask = {
      availableOn: briefDate,
      location: isStudio ? undefined : briefLocation.trim(),
      service: isStudio ? 'STUDIO' : undefined,
      size: 50,
    };
    // The server gives at most 50 at a time. Everybody who is free is shown, and in the order of the day, so nobody is always last.
    getPhotographers(ask).then(async res => {
      if (res.success && res.data) {
        const { content = [], totalPages = 1 } = res.data;
        const rest = await Promise.all(Array.from({ length: Math.max(0, totalPages - 1) }, (_, i) => getPhotographers({ ...ask, page: i + 1 })));
        const all = [...content, ...rest.flatMap(r => r.data?.content ?? [])];
        setPhotographers(inTurn([...new Map(all.map(p => [p.id, p])).values()], Math.floor(Date.now() / 86_400_000)));
      } else setPeopleLost(true);
    }).catch(() => setPeopleLost(true)).finally(() => setPhotographersLoading(false));
  };

  // ─── SLIDE 2: Best Matches ───

  // Client-side filter by budget, each price in the currency the budget was given in. A price that cannot be compared stays in the list.
  const filteredPhotographers = photographers.filter(p => {
    const max = state.quickBrief?.budgetMax;
    const pkgs = (p.packages || []).filter(pk => pk.price > 0);
    if (!max || pkgs.length === 0) return true;
    return pkgs.some(pk => {
      const from = (pk.currencyAbbreviation || 'RWF').toUpperCase() as CurrencyCode, to = briefCurrency.toUpperCase() as CurrencyCode;
      return !canConvert(from, to, rates) || convert(pk.price, from, to) <= max;
    });
  });

  // Send the user to the photographer's profile page instead of selecting them
  // in-wizard. The booking commitment now happens from view-profile, which
  // re-opens this wizard with the photographer pre-selected (via the
  // `preselectedPhotographerId` prop on this component).
  const handleViewProfile = (id: string) => {
    if (typeof window === 'undefined') return;
    window.location.href = `/user/photographers/view-profile?id=${encodeURIComponent(id)}`;
  };

  // ─── SLIDE 3: Package Selection ───

  const TIER_ORDER: Record<string, number> = { Essential: 1, Custom: 2, Premium: 3, Silver: 1, Gold: 2, Diamond: 3 };
  const sortedPackages = [...visiblePackages].sort((a, b) =>
    (TIER_ORDER[a.packageName] || 99) - (TIER_ORDER[b.packageName] || 99)
  );

  const handleSelectPackage = (id: string) => {
    // Reset extras when switching packages so stale counts don't carry over to a different price point.
    if (id !== state.selectedPackageId) {
      setExtraPhotos(0);
      setExtraVideos(0);
    }
    dispatch({ type: 'SET_SELECTED_PACKAGE', id });
  };
  const handlePackageContinue = () => {
    if (!state.selectedPackageId) return;
    dispatch({ type: 'SET_SLIDE', slide: 4 });
  };

  // ─── Custom package (negotiation) submit ───
  //
  // Short-circuits the rest of the wizard: instead of moving forward to
  // payment, we seed a chat conversation with the photographer and ship
  // the client to the dashboard inbox to negotiate. Same auth gate the
  // milestone step uses - if the client isn't logged in yet we flip
  // SHOW_AUTH and remember that the request needs to fire once they
  // come back authenticated.
  const submitCustomPackageRequest = useCallback(async () => {
    if (!state.selectedPhotographerId) {
      setCustomError('Pick a photographer first.');
      return;
    }
    if (!customPrice || customPrice <= 0) {
      setCustomError('Enter your proposed budget.');
      return;
    }
    if (customPhotos < 0 || customVideos < 0) {
      setCustomError('Photo and video counts must be zero or more.');
      return;
    }
    if (customPhotos === 0 && customVideos === 0) {
      setCustomError('Ask for at least one photo or video.');
      return;
    }
    setCustomError('');
    setCustomSubmitting(true);
    try {
      const photographerPkg = packages[0];
      const res = await sendCustomPackageRequest({
        photographerId: state.selectedPhotographerId,
        proposedPrice: customPrice,
        currencyCode: photographerPkg?.currencyAbbreviation || 'RWF',
        photoCount: customPhotos,
        videoCount: customVideos,
        notes: customNotes?.trim() || undefined,
      });
      if (res.success && res.data?.action === 1) {
        // Hop to the dashboard inbox with the photographer pre-selected.
        const dashboardBase = process.env.NEXT_PUBLIC_DASHBOARD_URL || 'https://dashboard.connekyt.com';
        const target = `${dashboardBase.replace(/\/$/, '')}/user/client/inbox?photographerId=${state.selectedPhotographerId}`;
        if (typeof window !== 'undefined') {
          window.location.href = target;
        }
        return;
      }
      setCustomError(res.data?.message || res.error || 'Could not send your request. Please try again.');
    } catch {
      setCustomError('Connection error. Please try again.');
    } finally {
      setCustomSubmitting(false);
    }
  }, [state.selectedPhotographerId, customPrice, customPhotos, customVideos, customNotes, packages]);

  const handleCustomPackageSubmit = () => {
    if (!isAuthenticated) {
      // Same pattern as handleMilestoneNext - pop the inline auth flow.
      // We also flag that, once auth closes, the wizard should auto-fire
      // the request on the user's behalf so they don't have to click
      // "Start negotiation" a second time.
      setCustomPendingAfterAuth(true);
      dispatch({ type: 'SHOW_AUTH', value: true });
      return;
    }
    submitCustomPackageRequest();
  };

  // Auth just closed AND we were mid-custom-request - fire it now.
  useEffect(() => {
    if (!customPendingAfterAuth) return;
    if (!isAuthenticated) return;
    if (state.showAuthInline) return;
    setCustomPendingAfterAuth(false);
    submitCustomPackageRequest();
  }, [customPendingAfterAuth, isAuthenticated, state.showAuthInline, submitCustomPackageRequest]);

  // ─── The event, then the overview with the payment ───
  //
  // The order a person thinks in: the day, the package, what is being celebrated, and at the end one page with everything on it, where
  // it can still be changed and where paying begins. Signing in is asked for there and not in the middle.

  /** The first thing that is missing, by the name of its field; the message goes with it. */
  const [evtMissing, setEvtMissing] = useState<EventField | null>(null);
  const readEvent = (): EventDetails | null => {
    const miss = (field: EventField, words: string) => { setEvtMissing(field); setEvtError(words); return null; };
    if (!state.quickBrief && !evtDate) return miss('day', 'Please select an event date');
    if (!evtTitle.trim()) return miss('title', 'Please enter an event title');
    if (!evtStartTime) return miss('start', 'Please select a start time');
    if (!isStudio && !(state.quickBrief ? state.quickBrief.eventLocation : evtLocation).trim()) return miss('place', 'Please enter the event location');
    if (isCoordinator && !evtOrganizer.trim()) return miss('organizer', 'Please enter the organizer name');
    const missingInvites = wishInvitesError(evtWishInvites);
    setEvtWishInvitesErr(missingInvites ?? null);
    if (missingInvites) { focusWishInvitesField(); return null; }
    setEvtMissing(null);
    setEvtError('');
    return {
      title: evtTitle.trim(), description: evtDescription.trim(),
      eventType: evtType, startTime: evtStartTime, endTime: evtEndTime,
      guestCount: typeof evtGuests === 'number' ? evtGuests : null, notes: evtNotes.trim(),
      organizer: evtOrganizer.trim(),
      tags: evtTags,
      groupDiscount: typeof evtGroupDiscount === 'number' ? evtGroupDiscount : 0,
      venueName: evtVenueName.trim(),
      streamFee: typeof evtStreamFee === 'number' && evtStreamFee > 0 ? evtStreamFee : undefined,
      streamFeeCurrencyId: evtStreamFeeCurrencyId || undefined,
      allowWishInvites: evtWishInvites === true,
    };
  };

  const handleEventNext = () => {
    const day = state.quickBrief?.eventDate || evtDate;
    if (day && !yearOk(day)) return;
    const details = readEvent();
    if (!details) return;
    setSubmitError('');
    dispatch({ type: 'SET_EVENT_DETAILS', data: details });
    if (!isAuthenticated) dispatch({ type: 'SHOW_AUTH', value: true });
  };

  /** The server says this booking is answered and signed before it is paid. */
  const [payAfterContract, setPayAfterContract] = useState(false);
  const handleCompleteBooking = async () => {
    if (!isAuthenticated) { dispatch({ type: 'SHOW_AUTH', value: true }); return; }
    // Somebody who has just signed in may turn out to be a coordinator, whose events need an organizer.
    const details = readEvent();
    if (!details) { dispatch({ type: 'SET_SLIDE', slide: 4 }); return; }
    const plan = computeMilestones(milestoneOption);
    dispatch({ type: 'SET_PAYMENT_MILESTONE', data: plan });
    await submitBooking(details, plan);
  };

  const submitBooking = async (details: EventDetails, plan: MilestoneConfig) => {
    // Client-side pre-check: the chosen date must not collide with the photographer's blocked windows.
    const eventDateStr = state.quickBrief?.eventDate || evtDate;
    const preCheck = state.selectedPhotographerId ? findDateConflict(eventDateStr, selectedPhotoBookedDates) : null;
    if (preCheck) {
      setSubmitError(describeConflict(preCheck) + ' Please choose another date.');
      return;
    }

    dispatch({ type: 'SET_SUBMITTING', value: true });
    setSubmitError('');

    try {
      // Build location string - include venue name if provided
      const baseLocation = state.quickBrief?.eventLocation || evtLocation.trim();
      const locationParts = [details.venueName, baseLocation].filter(Boolean);
      const locationStr = locationParts.join(', ') || baseLocation;

      const payload: Record<string, unknown> = {
        title: details.title,
        description: details.description,
        eventType: details.eventType,
        eventDate: state.quickBrief?.eventDate || evtDate,
        startTime: details.startTime ? `${details.startTime}:00` : undefined,
        endTime: details.endTime ? `${details.endTime}:00` : undefined,
        location: locationStr,
        photographerId: state.selectedPhotographerId || undefined,
        // Both outdoor and studio bookings are now package-based. the
        // backend validates that a STUDIO booking carries a package with
        // serviceType=STUDIO. The serviceType tag below is the only signal
        // distinguishing the two flows server-side.
        packageId: state.selectedPackageId || undefined,
        // The backend booking DTO (and the whole app) stores expected guests as
        // maxGuests; sending guestCount silently dropped the value, so the
        // dashboard edit modal showed it empty. Send the field the API reads.
        maxGuests: details.guestCount || undefined,
        notes: details.notes || undefined,
        price: effectiveTotal || undefined,
        ...(isStudio ? { serviceType: 'STUDIO' } : {}),
        // Coordinator-specific fields
        ...(details.organizer ? { eventOrganizer: details.organizer } : {}),
        ...(details.tags.length > 0 ? { eventTags: details.tags.join(',') } : {}),
        // Always send the discount when we're in coordinator mode so an
        // explicit 0 (or "user cleared the field") persists; otherwise the
        // backend leaves the previous value untouched and the dashboard
        // never reflects the change.
        ...(isCoordinator ? { groupDiscountPercentage: details.groupDiscount } : {}),
        // Stream fee is the per-viewer charge the coordinator sets, NOT the
        // photographer's package price. When a fee is set, ALWAYS send a
        // currency id alongside - fall back to the RWF row from the
        // currencies catalog so we never store a fee with no currency.
        ...(typeof details.streamFee === 'number' && details.streamFee > 0
            ? {
                streamFee: details.streamFee,
                streamFeeCurrencyId: details.streamFeeCurrencyId
                    || currencies.find(c => (c.code || '').toUpperCase() === 'RWF')?.id
                    || (currencies.length > 0 ? currencies[0].id : undefined),
              }
            : {}),
        eventVisibility: 'PUBLIC',
        allowWishInvites: details.allowWishInvites,
        // Escrow percentage from milestone selection
        escrowPercentage: plan.option === 'full' ? 100 : plan.option === 'half' ? 50 : 70,
      };

      const res = await createEvent(payload as Parameters<typeof createEvent>[0]);
      if (res.success) {
        // apiClient unwraps the backend { action, message, data } envelope, so
        // res.data IS the inner { event, booking, declarationId, paymentAmount,
        // ... } object. The old code read res.data.data (a double-unwrap) which
        // always resolved to undefined, so declarationId/paymentAmount were lost
        // and EVERY booking skipped the in-wizard payment modal and fell through
        // to the "Booking Created" screen without ever collecting the deposit.
        const innerData = (res.data ?? {}) as unknown as NonNullable<CreateEventResponse['data']>;
        const eventId = innerData?.event?.id || innerData?.id || undefined;
        const declarationId = innerData?.declarationId;
        setPayAfterContract((innerData as { payAfterContract?: boolean })?.payAfterContract === true);
        const payAmount = innerData?.paymentAmount;
        const currAbbr = innerData?.currencyAbbreviation;
        const currId = innerData?.currencyId;

        if (declarationId && payAmount && eventId) {
          // Photographer selected - open payment modal
          setPaymentDeclarationId(declarationId);
          setPaymentAmountValue(payAmount);
          setPaymentCurrencyCode(currAbbr || selectedPkg?.currencyAbbreviation || 'RWF');
          setPaymentCurrencyId(currId || '');
          setPaymentEventId(eventId);
          setShowPaymentModal(true);
          dispatch({ type: 'SET_SUBMITTING', value: false });
        } else {
          // No photographer (or no declaration) - direct success
          await clearDraft();
          dispatch({ type: 'SET_SUCCESS', eventId: eventId || undefined });
        }
      } else {
        // Surface backend DATE_UNAVAILABLE (409) in a friendly way and refresh the blocked-dates cache
        const rawData = res.data as unknown as Record<string, unknown> | undefined;
        const errorCode = (rawData?.error ?? rawData?.code) as string | undefined;
        if (res.statusCode === 409 || errorCode === 'DATE_UNAVAILABLE') {
          const conflictingEventDate = rawData?.conflictingEventDate as string | undefined;
          const bookingId = rawData?.conflictingBookingId as string | undefined;
          const synthetic: BookedDate = {
            date: eventDateStr,
            isFullDay: true,
            reason: 'booked',
            bookingId: bookingId || undefined,
            eventDate: conflictingEventDate || eventDateStr,
          };
          setSubmitError(describeConflict(synthetic) + ' Please choose another date.');
          // Refresh blocked dates so the calendar reflects the new conflict
          if (state.selectedPhotographerId) {
            const today = new Date();
            const future = new Date(today);
            future.setDate(future.getDate() + 365);
            const fmt = (d: Date) => d.toISOString().slice(0, 10);
            getBookedDates({ photographerId: state.selectedPhotographerId, from: fmt(today), to: fmt(future) })
              .then(r => { if (r.success) setSelectedPhotoBookedDates(Array.isArray(r.data) ? r.data : []); })
              .catch(() => {});
          }
        } else {
          setSubmitError(res.error || 'Failed to create booking. Please try again.');
        }
        dispatch({ type: 'SET_SUBMITTING', value: false });
      }
    } catch {
      setSubmitError('Connection error. Please try again.');
      dispatch({ type: 'SET_SUBMITTING', value: false });
    }
  };

  // ── Payment modal handlers ──

  const handlePaymentSuccess = async (refid: string) => {
    // The last page first and the payment window a moment later, so its "Paid" can be read and the form never shows in between.
    clearDraft().catch(() => {});
    if (preselectedPhotographerId) forget(preselectedPhotographerId);
    dispatch({ type: 'SET_SUCCESS', eventId: paymentEventId || undefined });
    setTimeout(() => setShowPaymentModal(false), 1600);
  };

  // Clean-up only. The server refuses while a payment prompt may still be approved, and then the buyer must not be told
  // the booking was cancelled: it completes if they approve (EVT-06).
  const cleanUpUnpaid = async (): Promise<'revoked' | 'prompt-live' | 'failed'> => {
    if (!paymentEventId) return 'failed';
    setIsRevoking(true);
    try {
      return await revokeUnpaidOutcome(paymentEventId);
    } finally {
      setIsRevoking(false);
    }
  };

  const handlePaymentError = async (error: string, kind?: 'unknown') => {
    // Nobody knows yet whether the money left. The payment window says what to do first and stays until it is closed by hand.
    if (kind === 'unknown') return;
    setShowPaymentModal(false);
    setSubmitError(afterPayment(await cleanUpUnpaid(), error));
  };

  const handlePaymentClose = async () => {
    setShowPaymentModal(false);
    setSubmitError(afterPayment(await cleanUpUnpaid()));
  };

  // ─── AUTH HANDLERS ───

  const handleAuthLogin = async () => {
    if (!loginEmail || !loginPassword) { setAuthError('Please fill in all fields'); return; }
    setAuthLoading(true); setAuthError('');
    try {
      const res = await login({ email: loginEmail, password: loginPassword });
      if (res.success && res.data?.token) {
        const d = res.data;
        await authLogin({
          id: d.id || d.customerId || '', firstName: d.firstName || '', lastName: d.lastName || '',
          email: d.email || loginEmail, phone: d.phone || '', customerId: d.customerId || '',
          customerType: d.customerType || 'Client',
        }, d.token!);
        dispatch({ type: 'SHOW_AUTH', value: false });
      } else {
        // Right password, unverified email: the backend has already emailed a
        // new code, so open the code box instead of showing an error.
        const pendingId = unverifiedLoginCustomerId(res.data);
        if (pendingId) {
          setOtpCustomerId(pendingId); setOtpEmail(loginEmail); setOtpPassword(loginPassword);
          setOtpValue(''); setAuthStep('otp');
          otpResend.markSent(`We sent a new code to ${loginEmail}.`);
          return;
        }
        setAuthError(res.data?.message || res.error || 'Incorrect email or password.');
      }
    } catch { setAuthError('Connection error. Please try again.'); }
    finally { setAuthLoading(false); }
  };

  const handleAuthSignup = async () => {
    if (!signupFirst || !signupLast || !signupEmail || !signupPhoneVal?.isValid || !signupPassword) {
      setAuthError('Please fill in all fields'); return;
    }
    setAuthLoading(true); setAuthError('');
    try {
      const res = await signup({
        firstName: signupFirst, lastName: signupLast, email: signupEmail,
        phone: signupPhoneVal?.digits ?? '', password: signupPassword, customerType: 'Client',
      });
      if (res.success && res.data) {
        setOtpCustomerId(res.data.customerId || '');
        setOtpEmail(signupEmail); setOtpPassword(signupPassword);
        otpResend.markSent();
        setAuthStep('otp'); setAuthError('');
      } else {
        const errMsg = res.data?.message || res.error || 'Could not create account.';
        if (errMsg.toLowerCase().includes('duplicate') || errMsg.toLowerCase().includes('already')) {
          setAuthError('This email is already registered. Please log in instead.');
        } else {
          setAuthError(errMsg);
        }
      }
    } catch { setAuthError('Connection error.'); }
    finally { setAuthLoading(false); }
  };

  const handleAuthOtp = async (typed?: string) => {
    const code = typed ?? otpValue;
    if (authLoading || otpRefusal.locked) return;
    if (!code || code.length < 6) { setAuthError('Please enter the verification code.'); return; }
    setAuthLoading(true); setAuthError(''); otpRefusal.clear();
    try {
      const res = await verifyOtp({ customerId: otpCustomerId, otp: code });
      if (res.success && res.data?.action === 1) {
        const loginRes = await login({ email: otpEmail, password: otpPassword });
        if (loginRes.success && loginRes.data?.token) {
          const d = loginRes.data;
          await authLogin({
            id: d.id || d.customerId || '', firstName: d.firstName || signupFirst,
            lastName: d.lastName || signupLast, email: d.email || otpEmail,
            phone: d.phone || (signupPhoneVal?.digits ?? ''), customerId: d.customerId || '',
            customerType: d.customerType || 'Client',
          }, d.token!);
          dispatch({ type: 'SHOW_AUTH', value: false });
        } else {
          setAuthError('Verified! Please switch to Log In.');
        }
      } else {
        // Wrong, expired or locked: the server's words, tries left and wait.
        setOtpValue('');
        otpRefusal.record(res, 'Incorrect or expired code.');
      }
    } catch { setAuthError('Connection error.'); }
    finally { setAuthLoading(false); }
  };

  const handleGoogleSuccess = async (tokenResponse: { access_token: string }) => {
    setGoogleLoading(true); setAuthError('');
    try {
      const infoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
      });
      if (!infoRes.ok) throw new Error();
      const info = await infoRes.json();
      const res = await googleAuth({
        accessToken: tokenResponse.access_token,
        email: info.email, firstName: info.given_name || '', lastName: info.family_name || '',
        customerType: 'Client',
      });
      if (res.success && res.data?.token) {
        const d = res.data;
        await authLogin({
          id: d.id || d.customerId || '', firstName: d.firstName || info.given_name || '',
          lastName: d.lastName || info.family_name || '', email: d.email || info.email || '',
          phone: d.phone || '', customerId: d.customerId || d.id || '',
          customerType: d.customerType || 'Client',
        }, d.token!);
        dispatch({ type: 'SHOW_AUTH', value: false });
      } else {
        setAuthError(res.data?.message || 'Google sign-in failed.');
      }
    } catch { setAuthError('Google sign-in failed.'); }
    finally { setGoogleLoading(false); }
  };

  const googleLogin = useGoogleLogin({
    onSuccess: handleGoogleSuccess,
    onError: () => { setGoogleLoading(false); setAuthError('Google sign-in cancelled.'); },
  });

  const contentScrollRef = React.useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (contentScrollRef.current) {
      contentScrollRef.current.scrollTop = 0;
    }
  }, [state.currentSlide, state.showAuthInline, state.showAvailabilityGate, state.bookingSuccess]);

  const activeGlobalError =
    (state.showAuthInline ? authError : '') ||
    (state.currentSlide === 0 ? briefError : '') ||
    (state.currentSlide === 2 ? customError : '') ||
    (state.currentSlide === 3 ? submitError : '') ||
    (state.currentSlide === 4 ? submitError || evtError : '');

  const clearActiveGlobalError = () => {
    setAuthError('');
    setBriefError('');
    setCustomError('');
    setSubmitError('');
    setEvtError('');
    setEvtMissing(null);
  };

  // ─── Helper: profile image ───
  const getProfileImg = (p: Photographer) => {
    const pic = p.profilePicture;
    if (!pic || pic === 'null' || pic === 'undefined') return null;
    if (pic.startsWith('http')) return pic;
    const base = (process.env.NEXT_PUBLIC_API_URL || 'https://backend.connekyt.com').replace(/\/+$/, '');
    return `${base}/${pic.replace(/^\//, '')}`;
  };


  return {
    payAfterContract, activeGlobalError, packagesLost, peopleLost, tryAgain: () => setTries(n => n + 1), authError, authLoading, authStep, briefBudgetMax, briefBudgetMin, briefCurrency, briefDate, briefError, briefLocFocused, briefLocSuggestions, briefLocation, briefPrefs, clearActiveGlobalError, computeMilestones, confirmAvailability, contentScrollRef, currencies, currencySymbol, customError, customNotes, customOpen, customPendingAfterAuth, customPhotos, customPrice, customSubmitting, customVideos, dispatch, displayCurrency, effectiveCurrency, effectiveTotal, eventTypes, evtDate, evtDescription, evtEndTime, evtError, evtGroupDiscount, evtGuests, evtLocation, evtNotes, evtOrganizer, evtStartTime, evtStreamFee, evtStreamFeeCurrencyId, evtTagInput, evtTags, evtTitle, evtType, evtVenueName, evtWishInvites, evtWishInvitesErr, extraPhotoPrice, extraPhotos, extraVideoPrice, extraVideos, filteredPhotographers, fmtLive, gateCalendarMonth, gateCanProceed, gateDate, gateDateConflict, gateDateIsPast, gateDateLabel, getProfileImg, googleLoading, googleLogin, handleAuthLogin, handleAuthOtp, handleAuthSignup, handleBriefNext, handleClose, handleCompleteBooking, handleCustomPackageSubmit, handleEventNext, evtMissing, wasKept, startAgain, handlePackageContinue, handlePaymentClose, handlePaymentError, handlePaymentSuccess, handleSelectPackage, handleViewProfile, isAuthenticated, isCoordinator, isRevoking, isStudio, loadingBriefLocGoogle, loadingVenueLocGoogle, loginEmail, loginPassword, milestoneOption, otpCustomerId, otpEmail, otpPassword, otpRefusal, otpResend, otpValue, packageCurrency, packages, packagesLoading, paymentAmountValue, paymentCurrencyCode, paymentCurrencyId, paymentDeclarationId, paymentEventId, photographerAvatar, photographerDisplayName, photographers, photographersLoading, pkgBasePrice, rates, selectedPhotoBookedDates, selectedPhotographer, selectedPkg, setAuthError, setAuthLoading, setAuthStep, setBriefBudgetMax, setBriefBudgetMin, setBriefCurrency, setBriefDate, setBriefError, setBriefLocFocused, setBriefLocation, setBriefPrefs, setCurrencies, setCustomError, setCustomNotes, setCustomOpen, setCustomPendingAfterAuth, setCustomPhotos, setCustomPrice, setCustomSubmitting, setCustomVideos, setDisplayCurrency, setEventTypes, setEvtDate, setEvtDescription, setEvtEndTime, setEvtError, setEvtGroupDiscount, setEvtGuests, setEvtLocation, setEvtNotes, setEvtOrganizer, setEvtStartTime, setEvtStreamFee, setEvtStreamFeeCurrencyId, setEvtTagInput, setEvtTags, setEvtTitle, setEvtType, setEvtVenueName, setEvtWishInvites, setEvtWishInvitesErr, setExtraPhotos, setExtraVideos, setGateCalendarMonth, setGateDate, setGoogleLoading, setIsRevoking, setLoginEmail, setLoginPassword, setMilestoneOption, setOtpCustomerId, setOtpEmail, setOtpPassword, setOtpValue, setPackagesLoading, setPaymentAmountValue, setPaymentCurrencyCode, setPaymentCurrencyId, setPaymentDeclarationId, setPaymentEventId, setPhotographersLoading, setSelectedPhotoBookedDates, setSelectedPhotographer, setShowLoginPassword, setShowPaymentModal, setShowSignupPassword, setSignupEmail, setSignupFirst, setSignupLast, setSignupPassword, setSignupPhoneVal, setSubmitError, setVenueLocFocused, showLoginPassword, showPaymentModal, showSignupPassword, signupEmail, signupFirst, signupLast, signupPassword, signupPhoneVal, sortedPackages, state, submitCustomPackageRequest, submitError, totalPrice, user, venueLocFocused, venueLocSuggestions, visiblePackages, yearOk,
  };
}
export type BookingLogic = ReturnType<typeof useBooking>;
