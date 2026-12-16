'use client';

import { displayName } from '@/lib/utils/publicName';
import { currencyFlagCountry } from '../../lib/currencyFlag';
import FlagCurrencySelect from './CurrencySelect';
import { WishInvitesField, focusWishInvitesField } from './wishes/WishInvitesField';
import { WishStyles } from './wishes/WishStyles';
import { wishInvitesError } from '@/lib/wishes/wishInvites';
import React, { useState, useEffect, useReducer, useCallback, useRef } from 'react';
import { confirmYear } from '../../lib/farFutureDate';
import PaymentCurrencyPreview, { type CurrencyCode, useLiveRates } from './PaymentCurrencyPreview';
import { useAuth } from '../providers/AuthProvider';
import { getAuthToken, getRefreshToken } from '@/lib/api/client';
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
import XentriPayModal from './XentriPayModal';
import InternationalPhoneInput, { type PhoneValue } from './phone/InternationalPhoneInput';
import { login } from '@/lib/APIs/auth/login/route';
import { signup } from '@/lib/APIs/auth/signup/route';
import { verifyOtp } from '@/lib/APIs/auth/verify-otp/route';
import { unverifiedLoginCustomerId } from '@/lib/auth/otp-resend';
import { useOtpResend } from '@/lib/auth/useOtpResend';
import OtpInput from '@/app/components/OtpInput';
import { useOtpRefusal } from '@/lib/auth/useOtpRefusal';
import { googleAuth } from '@/lib/APIs/auth/google/route';
import { saveDraft, loadDraft, clearDraft, type BookingDraft } from '@/lib/utils/bookingDraft';
import { useLocationSearch, type LocationSuggestion } from '@/lib/hybrid/locationSearch';
import { getPackageEffectivePrices, type EffectivePrice } from '@/lib/geoPricing';

// ─── Types ───

interface BookingWizardProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedPhotographerId?: string;
  preselectedPackageId?: string;
}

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
    // Selecting a photographer now opens the Availability Gate instead of jumping straight to packages.
    case 'SET_SELECTED_PHOTOGRAPHER': return { ...state, selectedPhotographerId: action.id, showAvailabilityGate: true };
    case 'SHOW_AVAILABILITY_GATE': return { ...state, selectedPhotographerId: action.id, showAvailabilityGate: true };
    case 'CONFIRM_AVAILABILITY': return { ...state, showAvailabilityGate: false, currentSlide: state.selectedPackageId ? 3 : 2 };
    // Just stores the selection - advancing to the Milestone slide happens on explicit Continue.
    case 'SET_SELECTED_PACKAGE': return { ...state, selectedPackageId: action.id };
    case 'SET_PAYMENT_MILESTONE': return { ...state, paymentMilestone: action.data, currentSlide: 4 };
    case 'SET_EVENT_DETAILS': return { ...state, eventDetails: action.data };
    case 'SET_SUBMITTING': return { ...state, isSubmitting: action.value };
    case 'SHOW_AUTH': return { ...state, showAuthInline: action.value };
    case 'SHOW_PREVIEW': return { ...state, showPhotographerPreview: action.id };
    case 'SET_SUCCESS': return { ...state, bookingSuccess: true, isSubmitting: false, createdEventId: action.eventId || null };
    case 'RESTORE_DRAFT': return {
      ...state,
      currentSlide: action.draft.currentSlide,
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

// ─── Styles ───
// Brand palette + visual tokens - change here and the whole wizard updates.

const ACCENT = '#083A85';
const ACCENT_DARK = '#062a63';
const OVERLAY_BG = 'rgba(8, 28, 60, 0.55)';
const PANEL_BG = '#ffffff';
const INPUT_BG = '#f8fafc';
const INPUT_BORDER = '#e2e8f0';
const TEXT_PRIMARY = '#0f172a';
const TEXT_SECONDARY = '#475569';
const TEXT_MUTED = '#64748b';

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '12px 14px', background: INPUT_BG,
  border: `1.5px solid ${INPUT_BORDER}`, borderRadius: 10, color: TEXT_PRIMARY,
  fontSize: 16, outline: 'none', boxSizing: 'border-box',
};

const btnPrimary: React.CSSProperties = {
  width: '100%', padding: '13px 20px',
  background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT_DARK})`,
  border: 'none', borderRadius: 12, color: '#fff', fontSize: 15, fontWeight: 700, cursor: 'pointer',
  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
  boxShadow: '0 10px 24px -10px rgba(8,58,133,0.55)',
  transition: 'transform 0.18s, box-shadow 0.18s, opacity 0.18s',
  fontFamily: 'inherit',
};

const btnSecondary: React.CSSProperties = {
  padding: '10px 18px', background: '#ffffff',
  border: `1.5px solid ${INPUT_BORDER}`, borderRadius: 10,
  color: TEXT_SECONDARY, fontSize: 14, fontWeight: 600, cursor: 'pointer',
  transition: 'all 0.18s',
  fontFamily: 'inherit',
};

const INCLUSIVITY_OPTIONS = [
  'Live Stream', 'Photobook', 'Video Coverage', 'Drone', 'Same-Day Edits', 'Photo Booth',
];


// ─── Main Component ───

// Helper: find a blocked entry matching a "YYYY-MM-DD" date
function findDateConflict(dateStr: string, bookedDates: BookedDate[]): BookedDate | null {
  if (!dateStr) return null;
  return bookedDates.find(b => b.date === dateStr) || null;
}

// Helper: human-readable reason for a blocked date. There's only one kind
// of block now - the photographer is fully booked (client bookings reached
// their per-day capacity) or has marked the day unavailable themselves.
function describeConflict(b: BookedDate): string {
  return `The photographer is fully booked on ${b.date}.`;
}

function flagCode(code?: string): string | null {
  return currencyFlagCountry(code);
}

// ─── Visual styles for the wizard shell, stepper, and inputs/buttons ───
// Scoped via the .bw-* class prefix so nothing leaks. Keeps the existing
// inline-style world working - these are layered on top.
function BookingWizardStyles() {
  return (
    <style>{`
      @keyframes bwFadeIn { from { opacity: 0 } to { opacity: 1 } }
      @keyframes bwSlideUp {
        from { opacity: 0; transform: translateY(20px) scale(0.96); }
        to   { opacity: 1; transform: translateY(0) scale(1); }
      }

      /* Overlay + panel */
      .bw-overlay {
        position: fixed;
        inset: 0;
        z-index: 9998;
        background: rgba(8, 28, 60, 0.55);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        animation: bwFadeIn 0.2s ease-out;
      }
      .bw-panel {
        position: relative;
        width: 100%;
        max-width: 720px;
        max-height: 92vh;
        background: #fff;
        border-radius: 24px;
        box-shadow: 0 30px 80px -20px rgba(8, 28, 60, 0.40), 0 0 0 1px rgba(8, 58, 133, 0.06);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        animation: bwSlideUp 0.32s cubic-bezier(0.22, 1, 0.36, 1);
        font-family: 'Pragati Narrow', system-ui, sans-serif;
      }

      /* Branded header - 3 columns: [back] [eyebrow] [close] */
      .bw-header {
        position: relative;
        background: linear-gradient(135deg, #083A85 0%, #062a63 100%);
        color: #fff;
        padding: 16px 18px;
        display: flex;
        align-items: center;
        gap: 12px;
        overflow: hidden;
      }
      .bw-header::before {
        content: '';
        position: absolute;
        inset: 0;
        background-image: radial-gradient(rgba(255,255,255,0.10) 1px, transparent 1px);
        background-size: 18px 18px;
        opacity: 0.5;
        pointer-events: none;
      }
      .bw-header-text {
        position: relative;
        z-index: 1;
        flex: 1;
        min-width: 0;
        text-align: center;
      }
      .bw-header-eyebrow {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 0.7rem;
        font-weight: 700;
        letter-spacing: 0.10em;
        text-transform: uppercase;
        color: rgba(255, 255, 255, 0.85);
      }
      .bw-header-eyebrow i { color: #ffd28a; }
      .bw-header-title {
        margin: 4px 0 0;
        font-size: 1.15rem;
        font-weight: 800;
        color: #fff;
        letter-spacing: -0.01em;
        line-height: 1.2;
      }
      .bw-header-back,
      .bw-header-close {
        position: relative;
        z-index: 1;
        width: 36px;
        height: 36px;
        border-radius: 50%;
        border: none;
        background: rgba(255, 255, 255, 0.18);
        color: #fff;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 0.95rem;
        flex-shrink: 0;
        transition: background 0.18s, transform 0.18s;
        font-family: inherit;
      }
      .bw-header-close:hover { background: rgba(255, 255, 255, 0.30); transform: scale(1.06); }
      .bw-header-back:hover  { background: rgba(255, 255, 255, 0.30); transform: translateX(-2px); }
      /* Spacer keeps the eyebrow centered when the back button is hidden */
      .bw-header-spacer { width: 36px; height: 36px; flex-shrink: 0; }

      /* Step indicator */
      .bw-stepper {
        display: flex;
        align-items: center;
        padding: 18px 24px;
        gap: 0;
        background: linear-gradient(180deg, rgba(8,58,133,0.04) 0%, transparent 100%);
        border-bottom: 1px solid #f1f5f9;
      }
      .bw-step {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        flex: 0 0 auto;
      }
      .bw-step-circle {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 0.78rem;
        font-weight: 700;
        background: #fff;
        color: #94a3b8;
        border: 2px solid #e2e8f0;
        transition: background 0.2s, color 0.2s, border-color 0.2s, box-shadow 0.2s;
      }
      .bw-step.is-active .bw-step-circle {
        background: #083A85;
        color: #fff;
        border-color: #083A85;
        box-shadow: 0 0 0 4px rgba(8, 58, 133, 0.15);
      }
      .bw-step.is-done .bw-step-circle {
        background: #083A85;
        color: #fff;
        border-color: #083A85;
      }
      .bw-step-label {
        font-size: 0.62rem;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: #94a3b8;
        white-space: nowrap;
      }
      .bw-step.is-active .bw-step-label,
      .bw-step.is-done .bw-step-label { color: #083A85; }
      .bw-step-line {
        flex: 1;
        height: 2px;
        background: #e2e8f0;
        border-radius: 2px;
        margin: 0 4px 22px;
        transition: background 0.32s ease-out;
      }
      .bw-step-line.is-done { background: #083A85; }

      /* Content scroll area */
      .bw-content {
        flex: 1;
        overflow-y: auto;
        padding: 24px;
        scrollbar-width: thin;
        scrollbar-color: rgba(8,58,133,0.25) transparent;
      }
      .bw-content::-webkit-scrollbar { width: 8px; }
      .bw-content::-webkit-scrollbar-track { background: transparent; }
      .bw-content::-webkit-scrollbar-thumb { background: rgba(8,58,133,0.25); border-radius: 4px; }

      /* Form inputs - enforce 16px to prevent iOS Safari auto-zoom */
      .bw-panel input:not([type="checkbox"]):not([type="radio"]),
      .bw-panel select,
      .bw-panel textarea {
        font-size: 16px !important;
        color: #0f172a !important;
        -webkit-text-fill-color: #0f172a !important;
        font-family: inherit;
      }
      .bw-panel select {
        appearance: none !important;
        -webkit-appearance: none !important;
        background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'><path d='M1 1l4 4 4-4' stroke='%23083A85' stroke-width='2' fill='none' stroke-linecap='round'/></svg>") !important;
        background-repeat: no-repeat !important;
        background-position: right 14px center !important;
        padding-right: 36px !important;
        cursor: pointer;
      }
      .bw-panel input:not([type="checkbox"]):not([type="radio"]):focus,
      .bw-panel select:focus,
      .bw-panel textarea:focus {
        border-color: #083A85 !important;
        box-shadow: 0 0 0 4px rgba(8, 58, 133, 0.10);
        background: #fff !important;
      }
      .bw-panel input::placeholder,
      .bw-panel textarea::placeholder { color: #94a3b8; }

      /* When payment modal opens over the wizard, dim the panel gracefully */
      .bw-panel.is-modal-active {
        opacity: 0.15;
        filter: blur(2px);
        pointer-events: none;
        transition: opacity 0.22s ease, filter 0.22s ease;
      }

      /* Primary button hover (matches the gradient inline style) */
      .bw-panel button[style*="linear-gradient(135deg, rgb(8, 58, 133)"]:hover:not(:disabled),
      .bw-panel button[style*="linear-gradient(135deg, #083A85"]:hover:not(:disabled) {
        transform: translateY(-1px);
        box-shadow: 0 14px 30px -10px rgba(8, 58, 133, 0.7) !important;
      }
      .bw-panel button:disabled { opacity: 0.55; cursor: not-allowed; }
      .bw-panel button:focus-visible {
        outline: 2px solid #083A85;
        outline-offset: 2px;
      }

      /* Mobile. Two issues forced the redesign here:
           1. vh includes the area behind dynamic browser chrome (iOS
              Safari URL bar, Android Chrome address bar at the bottom,
              status bar / notch at the top). At 96vh the bottom-anchored
              panel slid UNDER the top chrome on some devices and the
              .bw-header (with the close X) was hidden, so viewers
              couldn't exit the wizard.
           2. Even without the chrome overlap, the panel touched the
              very top edge / status bar so the close button was hard
              to tap one-handed.
         Fix: use dvh (dynamic viewport height; Safari 15.4+, Chrome
         108+) which DOES exclude dynamic chrome, cap at 92dvh, and add
         env(safe-area-inset-top) padding to the overlay so the panel
         can never slide under the iOS notch / status bar. The double
         max-height declaration provides a vh fallback for older
         browsers that don't understand dvh. */
      @media (max-width: 600px) {
        .bw-overlay {
          padding: 0;
          padding-top: env(safe-area-inset-top, 0px);
          align-items: flex-end;
        }
        .bw-panel {
          max-height: 92vh;
          max-height: 92dvh;
          border-radius: 20px 20px 0 0;
          max-width: 100%;
        }
        .bw-header { padding: 14px 14px; }
        .bw-header-title { font-size: 1rem; }
        .bw-header-eyebrow { font-size: 0.62rem; }
        .bw-header-back, .bw-header-close, .bw-header-spacer { width: 32px; height: 32px; }
        .bw-stepper { padding: 14px 14px; }
        .bw-step-circle { width: 26px; height: 26px; font-size: 0.7rem; }
        .bw-step-label { font-size: 0.52rem; letter-spacing: 0.04em; }
        .bw-step-line { margin: 0 2px 18px; }
        .bw-content { padding: 18px; }
      }

      @media (prefers-reduced-motion: reduce) {
        .bw-overlay, .bw-panel { animation: none; }
      }
    `}</style>
  );
}

// ─── Service-type chooser ───
// Two plain-language choice cards (Outdoor vs Indoor). Purely
// presentational: it calls onChange with the SAME 'OUTDOOR' | 'STUDIO' values
// the wizard already dispatches via SET_SERVICE_TYPE, so no booking logic,
// pricing, or payload changes - only how the choice is presented. Rendered
// in both the Quick Brief and the Availability Gate. ("STUDIO" remains the
// internal enum value to avoid touching DB rows, controllers, and analytics.)
const SERVICE_TYPE_OPTIONS = [
  {
    val: 'OUTDOOR' as const,
    icon: 'bi-geo-alt',
    title: 'Outdoor',
    desc: 'The photographer comes to your venue or event location.',
  },
  {
    val: 'STUDIO' as const,
    icon: 'bi-camera2',
    title: 'Indoor',
    desc: 'A photo / video shoot at the photographer’s own studio.',
  },
];

function ServiceTypeChooser({
  value,
  onChange,
  style,
}: {
  value: 'OUTDOOR' | 'STUDIO';
  onChange: (v: 'OUTDOOR' | 'STUDIO') => void;
  style?: React.CSSProperties;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="What would you like to book?"
      style={{ display: 'flex', flexWrap: 'wrap', gap: 10, ...style }}
    >
      {SERVICE_TYPE_OPTIONS.map(opt => {
        const active = value === opt.val;
        return (
          <button
            key={opt.val}
            type="button"
            data-ck-shape="card"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.val)}
            style={{
              flex: '1 1 200px',
              minWidth: 0,
              position: 'relative',
              display: 'flex',
              alignItems: 'flex-start',
              gap: 12,
              textAlign: 'left',
              padding: '14px 16px',
              paddingRight: 34,
              borderRadius: 14,
              cursor: 'pointer',
              fontFamily: 'inherit',
              border: `1.5px solid ${active ? ACCENT : INPUT_BORDER}`,
              background: active ? 'rgba(8,58,133,0.05)' : '#ffffff',
              boxShadow: active ? '0 0 0 3px rgba(8,58,133,0.10)' : 'none',
              transition: 'border-color 0.18s, background 0.18s, box-shadow 0.18s',
            }}
          >
            <span
              aria-hidden="true"
              style={{
                flex: 'none',
                width: 40,
                height: 40,
                borderRadius: 12,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 18,
                background: active ? `linear-gradient(135deg, ${ACCENT}, ${ACCENT_DARK})` : '#f1f5f9',
                color: active ? '#ffffff' : ACCENT,
                transition: 'background 0.18s, color 0.18s',
              }}
            >
              <i className={`bi ${opt.icon}`} />
            </span>
            <span style={{ minWidth: 0 }}>
              <span
                style={{
                  display: 'block',
                  fontSize: 14.5,
                  fontWeight: 700,
                  color: active ? ACCENT : TEXT_PRIMARY,
                }}
              >
                {opt.title}
              </span>
              <span
                style={{
                  display: 'block',
                  marginTop: 3,
                  fontSize: 12,
                  lineHeight: 1.45,
                  color: TEXT_MUTED,
                }}
              >
                {opt.desc}
              </span>
            </span>
            <i
              className="bi bi-check-circle-fill"
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: 12,
                right: 12,
                fontSize: 16,
                color: ACCENT,
                opacity: active ? 1 : 0,
                transition: 'opacity 0.18s',
              }}
            />
          </button>
        );
      })}
    </div>
  );
}

// Tiny visual atom - bundled flag image + currency code. Used inside
// the custom CurrencySelect since native <option> elements strip HTML.
function CurrencyChip({ code, size = 18 }: { code: string; size?: number }) {
  const cc = flagCode(code);
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
      {cc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/flags/${cc}.svg`}
          alt=""
          width={size + 6}
          height={Math.round((size + 6) * 0.75)}
          style={{ display: 'block', borderRadius: 2, objectFit: 'cover', flex: 'none' }}
          loading="lazy"
        />
      ) : (
        <span style={{ fontSize: size, lineHeight: 1, flex: 'none' }} aria-hidden="true">🌐</span>
      )}
      <span>{code}</span>
    </span>
  );
}

// Custom currency dropdown - looks like the inputStyle trigger but the
// popover renders flag images via CurrencyChip (native <select> can't).
function CurrencySelect({
  value, options, onChange,
}: {
  value: string;
  options: { id: string; code: string }[];
  onChange: (code: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} style={{ position: 'relative', flex: '0 0 auto', minWidth: 118 }}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        style={{
          ...inputStyle,
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          cursor: 'pointer',
          textAlign: 'left',
        }}
      >
        <CurrencyChip code={value} />
        <i className="bi bi-chevron-up" aria-hidden="true" style={{ color: '#94a3b8', fontSize: 11, flex: 'none' }} />
      </button>
      {open && (
        <ul
          role="listbox"
          aria-label="Currency"
          style={{
            position: 'absolute',
            bottom: 'calc(100% + 6px)',
            left: 0,
            right: 0,
            zIndex: 50,
            margin: 0,
            padding: 4,
            listStyle: 'none',
            background: '#fff',
            border: `1px solid rgba(8, 58, 133, 0.12)`,
            borderRadius: 12,
            boxShadow: '0 16px 36px -12px rgba(8, 58, 133, 0.22), 0 4px 10px rgba(0,0,0,0.06)',
            maxHeight: 260,
            overflowY: 'auto',
            scrollbarWidth: 'thin',
            scrollbarColor: 'rgba(8,58,133,0.25) transparent',
          }}
        >
          {options.map(opt => {
            const isSelected = opt.code === value;
            return (
              <li key={opt.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => { onChange(opt.code); setOpen(false); }}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    background: isSelected ? 'rgba(8,58,133,0.08)' : 'transparent',
                    border: 'none',
                    borderRadius: 8,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontSize: 14,
                    color: isSelected ? ACCENT : TEXT_PRIMARY,
                    fontWeight: isSelected ? 700 : 500,
                    textAlign: 'left',
                  }}
                >
                  <CurrencyChip code={opt.code} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

const BookingWizard: React.FC<BookingWizardProps> = ({
  isOpen, onClose, preselectedPhotographerId, preselectedPackageId,
}) => {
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
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [eventTypes, setEventTypes] = useState<EventType[]>([]);
  const [previewPhotographer, setPreviewPhotographer] = useState<Photographer | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewBookedDates, setPreviewBookedDates] = useState<BookedDate[]>([]);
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
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>('USD');
  const { format: formatLive } = useLiveRates();
  const fmtLive = (val: number) => formatLive(val, (paymentCurrencyCode || 'RWF') as CurrencyCode, displayCurrency);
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
      setGateDate(briefDate || '');
      if (briefDate) {
        const [yr, mo] = briefDate.split('-').map(Number);
        if (!isNaN(yr) && !isNaN(mo)) setGateCalendarMonth({ year: yr, month: mo - 1 });
      }
    }
  }, [state.showAvailabilityGate, briefDate]);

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
      dispatch({ type: 'SET_QUICK_BRIEF', data: { ...state.quickBrief, eventDate: gateDate } });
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
    evtVenueName,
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
      // Skip to package selection for pre-selected photographer
      dispatch({ type: 'SET_SELECTED_PHOTOGRAPHER', id: preselectedPhotographerId });
      if (preselectedPackageId) {
        dispatch({ type: 'SET_SELECTED_PACKAGE', id: preselectedPackageId });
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

  // ── Auto-fill defaults when preselected photographer (Quick Brief skipped) ──
  useEffect(() => {
    if (!isOpen || !preselectedPhotographerId) return;
    // Set default event date to 7 days from today
    const defaultDate = new Date();
    defaultDate.setDate(defaultDate.getDate() + 7);
    const dateStr = defaultDate.toISOString().split('T')[0];
    setEvtDate(dateStr);
    setEvtStartTime('09:00');
    // Fetch photographer info to auto-fill location
    getPhotographerById(preselectedPhotographerId).then(res => {
      if (res.success && res.data) {
        const raw = res.data as unknown as Record<string, unknown>;
        const pData = (raw?.data ? raw.data : res.data) as Photographer;
        if (pData.city) setEvtLocation(pData.city);
      }
    }).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, preselectedPhotographerId]);

  // ── Fetch packages when photographer selected ──
  useEffect(() => {
    if (!state.selectedPhotographerId) return;
    setPackagesLoading(true);
    getPublicPhotographerPackages(state.selectedPhotographerId).then(res => {
      if (res.success && res.data) {
        const raw = res.data as unknown;
        const pkgs = Array.isArray(raw) ? raw : (raw as Record<string, unknown>)?.data
          ? ((raw as Record<string, unknown>).data as PublicPackage[]) : [];
        setPackages((pkgs as PublicPackage[]).filter(p => p.isActive));
      }
    }).catch(() => {}).finally(() => setPackagesLoading(false));
  }, [state.selectedPhotographerId]);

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
    // Try local list first (non-preselected flow already loaded it)
    const fromList = photographers.find(p => p.id === state.selectedPhotographerId);
    if (fromList) { setSelectedPhotographer(fromList); return; }
    // Otherwise fetch (preselected flow, list may not be loaded)
    getPhotographerById(state.selectedPhotographerId).then(res => {
      if (res.success && res.data) {
        const raw = res.data as unknown as Record<string, unknown>;
        setSelectedPhotographer((raw?.data ? raw.data : res.data) as Photographer);
      }
    }).catch(() => {});
  }, [state.selectedPhotographerId, photographers]);

  // ── Fetch photographer preview ──
  useEffect(() => {
    if (!state.showPhotographerPreview) { setPreviewPhotographer(null); return; }
    setPreviewLoading(true);
    getPhotographerById(state.showPhotographerPreview).then(res => {
      if (res.success && res.data) {
        const raw = res.data as unknown as Record<string, unknown>;
        setPreviewPhotographer((raw?.data ? raw.data : res.data) as Photographer);
      }
    }).catch(() => {}).finally(() => setPreviewLoading(false));
    // Fetch booked dates (next 60 days)
    const today = new Date();
    const future = new Date(today);
    future.setDate(future.getDate() + 60);
    getBookedDates({
      photographerId: state.showPhotographerPreview,
      from: today.toISOString().split('T')[0],
      to: future.toISOString().split('T')[0],
    }).then(res => {
      if (res.success && Array.isArray(res.data)) setPreviewBookedDates(res.data);
    }).catch(() => {});
  }, [state.showPhotographerPreview]);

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

  // ── Body scroll lock ──
  useEffect(() => {
    if (isOpen) {
      const scrollY = window.scrollY;
      document.body.style.position = 'fixed';
      document.body.style.top = `-${scrollY}px`;
      document.body.style.width = '100%';
      return () => {
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.width = '';
        window.scrollTo(0, scrollY);
      };
    }
  }, [isOpen]);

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
    getPhotographers({
      availableOn: briefDate,
      location: isStudio ? undefined : briefLocation.trim(),
      service: isStudio ? 'STUDIO' : undefined,
      size: 50,
    }).then(res => {
      if (res.success && res.data) {
        const raw = res.data as unknown as Record<string, unknown>;
        const list = (raw?.content || raw?.data || res.data) as Photographer[];
        setPhotographers(Array.isArray(list) ? list : []);
      }
    }).catch(() => {}).finally(() => setPhotographersLoading(false));
  };

  // ─── SLIDE 2: Best Matches ───

  // Client-side filter by budget
  const filteredPhotographers = photographers.filter(p => {
    const pkgs = p.packages || [];
    if (pkgs.length === 0) return true;
    const minPrice = Math.min(...pkgs.map(pk => pk.price || 0));
    return minPrice <= (state.quickBrief?.budgetMax || Infinity);
  });

  // Send the user to the photographer's profile page instead of selecting them
  // in-wizard. The booking commitment now happens from view-profile, which
  // re-opens this wizard with the photographer pre-selected (via the
  // `preselectedPhotographerId` prop on this component).
  const handleViewProfile = (id: string) => {
    if (typeof window === 'undefined') return;
    onClose();
    window.location.href = `/user/photographers/view-profile?id=${encodeURIComponent(id)}`;
  };

  // ─── SLIDE 3: Package Selection ───

  const TIER_ORDER: Record<string, number> = { Essential: 1, Custom: 2, Premium: 3, Silver: 1, Gold: 2, Diamond: 3 };
  const sortedPackages = [...visiblePackages].sort((a, b) =>
    (TIER_ORDER[a.packageName] || 99) - (TIER_ORDER[b.packageName] || 99)
  );

  // Per-tier gradient backdrops for the package badges. CSS `background`
  // accepts gradient strings, so the same lookup site works as before - the
  // returned string just renders as a metallic gradient instead of a solid
  // colour. Silver = brushed-steel grey, Gold = amber/honey, Diamond = an
  // iridescent cyan-purple-blue. Old tier names kept as synonyms in case any
  // legacy package row still has them.
  const tierColors: Record<string, string> = {
    Silver:    'linear-gradient(135deg, #94A3B8 0%, #CBD5E1 45%, #64748B 100%)',
    Gold:      'linear-gradient(135deg, #F59E0B 0%, #FBBF24 50%, #D97706 100%)',
    Diamond:   'linear-gradient(135deg, #06B6D4 0%, #A78BFA 55%, #3B82F6 100%)',
    Essential: 'linear-gradient(135deg, #94A3B8 0%, #CBD5E1 45%, #64748B 100%)',
    Custom:    'linear-gradient(135deg, #F59E0B 0%, #FBBF24 50%, #D97706 100%)',
    Premium:   'linear-gradient(135deg, #06B6D4 0%, #A78BFA 55%, #3B82F6 100%)',
  };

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
    dispatch({ type: 'SET_SLIDE', slide: 3 });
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

  // ─── SLIDE 4: Payment Milestone ───

  const handleMilestoneNext = () => {
    const milestone = computeMilestones(milestoneOption);
    dispatch({ type: 'SET_PAYMENT_MILESTONE', data: milestone });
    // Gate: require auth before event details so we can detect coordinator role
    if (!isAuthenticated) {
      dispatch({ type: 'SHOW_AUTH', value: true });
    }
  };

  // ─── SLIDE 5: Event Details + Submit ───

  const handleCompleteBooking = async () => {
    // Validate date & location when Quick Brief was skipped
    if (!state.quickBrief) {
      if (!evtDate) { setEvtError('Please select an event date'); return; }
      if (!yearOk(evtDate)) return;
      if (!evtLocation.trim()) { setEvtError('Please enter the event location'); return; }
    }
    if (!evtTitle.trim()) { setEvtError('Please enter an event title'); return; }
    if (!evtStartTime) { setEvtError('Please select a start time'); return; }
    if (isCoordinator && !evtOrganizer.trim()) { setEvtError('Please enter the organizer name'); return; }
    const missingInvites = wishInvitesError(evtWishInvites);
    setEvtWishInvitesErr(missingInvites ?? null);
    if (missingInvites) { focusWishInvitesField(); return; }
    setEvtError('');

    const details: EventDetails = {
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
    dispatch({ type: 'SET_EVENT_DETAILS', data: details });
    await submitBooking(details);
  };

  const submitBooking = async (details: EventDetails) => {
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
        priceCurrency: selectedPkg?.currencyAbbreviation || 'RWF',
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
        ...(state.paymentMilestone ? {
          escrowPercentage: state.paymentMilestone.option === 'full' ? 100
            : state.paymentMilestone.option === 'half' ? 50 : 70,
        } : {}),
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
    setShowPaymentModal(false);
    await clearDraft();
    dispatch({ type: 'SET_SUCCESS', eventId: paymentEventId || undefined });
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

  const handlePaymentError = async (error: string) => {
    setShowPaymentModal(false);
    const outcome = await cleanUpUnpaid();
    setSubmitError(
      outcome === 'prompt-live'
        ? 'We could not confirm your payment yet. If you approved it on your phone, your booking will complete. Check your email in a few minutes before trying again.'
        : `Payment failed: ${error}. Please try again.`,
    );
  };

  const handlePaymentClose = async () => {
    setShowPaymentModal(false);
    const outcome = await cleanUpUnpaid();
    setSubmitError(
      outcome === 'prompt-live'
        ? 'Your payment prompt may still be waiting on your phone. If you approve it, your booking will complete. Check your email in a few minutes before trying again.'
        : 'Payment was not completed. Please try again.',
    );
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
    (state.currentSlide === 4 ? submitError || evtError : '');

  const clearActiveGlobalError = () => {
    setAuthError('');
    setBriefError('');
    setCustomError('');
    setSubmitError('');
    setEvtError('');
  };

  // ─── Helper: profile image ───
  const getProfileImg = (p: Photographer) => {
    const pic = p.profilePicture;
    if (!pic || pic === 'null' || pic === 'undefined') return null;
    if (pic.startsWith('http')) return pic;
    const base = (process.env.NEXT_PUBLIC_API_URL || 'https://backend.connekyt.com').replace(/\/+$/, '');
    return `${base}/${pic.replace(/^\//, '')}`;
  };

  if (!isOpen) return null;

  // ─── RENDER ───

  return (
    <>
      <BookingWizardStyles />
      <div className="bw-overlay ck-keep-radius">
        <div className={`bw-panel${showPaymentModal ? ' is-modal-active' : ''}`} role="dialog" aria-modal="true" aria-label="Book a photographer">
          {/* Branded header strip - back button (left) + eyebrow + close (right) */}
          <header className="bw-header">
            {(() => {
              const canGoBack =
                !state.bookingSuccess &&
                (state.showAuthInline || state.showAvailabilityGate || state.currentSlide > 0);
              if (!canGoBack) return <div className="bw-header-spacer" aria-hidden="true" />;
              return (
                <button
                  type="button"
                  className="bw-header-back"
                  onClick={() => {
                    if (state.showAuthInline) {
                      dispatch({ type: 'SHOW_AUTH', value: false });
                      return;
                    }
                    if (state.showAvailabilityGate) {
                      if (state.quickBrief) dispatch({ type: 'SET_SLIDE', slide: 1 });
                      else handleClose();
                      return;
                    }
                    if (state.currentSlide > 0) {
                      dispatch({ type: 'SET_SLIDE', slide: state.currentSlide - 1 });
                    }
                  }}
                  aria-label="Go to previous step"
                >
                  <i className="bi bi-arrow-left" aria-hidden="true" />
                </button>
              );
            })()}
            <div className="bw-header-text">
              <span className="bw-header-eyebrow">
                <i className="bi bi-search" aria-hidden="true" /> Find a Photographer · Direct booking
              </span>
              {state.bookingSuccess && (
                <h2 className="bw-header-title">You&apos;re all set!</h2>
              )}
            </div>
            <button
              type="button"
              className="bw-header-close"
              onClick={handleClose}
              aria-label="Close booking wizard"
            >
              <i className="bi bi-x-lg" aria-hidden="true" />
            </button>
          </header>

          {/* Step indicator (hidden on overlays/success) */}
          {!state.bookingSuccess && !state.showAuthInline && !state.showAvailabilityGate && (
            <div className="bw-stepper" aria-label="Booking progress">
              {(['Brief', 'Photographer', 'Package', 'Payment', 'Details'] as const).map((label, i, arr) => {
                const isActive = i === state.currentSlide;
                const isDone = i < state.currentSlide;
                return (
                  <React.Fragment key={label}>
                    <div className={`bw-step${isActive ? ' is-active' : ''}${isDone ? ' is-done' : ''}`}>
                      <div className="bw-step-circle" aria-current={isActive ? 'step' : undefined}>
                        {isDone ? <i className="bi bi-check-lg" aria-hidden="true" /> : i + 1}
                      </div>
                      <span className="bw-step-label">{label}</span>
                    </div>
                    {i < arr.length - 1 && (
                      <div className={`bw-step-line${isDone ? ' is-done' : ''}`} aria-hidden="true" />
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          )}

          {/* Content area (scrollable) */}
          <div ref={contentScrollRef} className="bw-content">

            {/* ── Success state ── */}
            {state.bookingSuccess ? (
              <div style={{ textAlign: 'center', padding: '48px 20px' }}>
                <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'linear-gradient(135deg, #10b981, #059669)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
                  <i className="bi bi-check-lg" style={{ fontSize: 32, color: '#fff' }}></i>
                </div>
                <h2 style={{ color: '#111827', fontSize: 22, fontWeight: 700, margin: '0 0 8px' }}>
                  {paymentDeclarationId ? 'Booking Confirmed!' : 'Booking Reserved!'}
                </h2>
                <p style={{ color: '#40444d', fontSize: 14, lineHeight: 1.55, maxWidth: 440, margin: '0 auto 24px' }}>
                  {paymentDeclarationId
                    ? 'Your escrow deposit has been processed and the photographer has been notified. Open your Dashboard to view acceptance status, track deliverables, and manage your booking.'
                    : 'Your booking has been created. Open your Dashboard to view photographer acceptance, confirm your booking, and complete your escrow payment.'}
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 360, margin: '0 auto' }}>
                  <button onClick={() => {
                    const dashboardUrl = (process.env.NEXT_PUBLIC_DASHBOARD_URL || 'https://dashboard.connekyt.com').replace(/\/$/, '');
                    const rawRole = (user?.customerType || 'client').trim().toLowerCase().replace(/_/g, '-');
                    const userType =
                      rawRole === 'photographer' || rawRole === 'videographer'
                        ? 'photographer'
                        : rawRole === 'event-coordinator' || rawRole === 'eventcoordinator' || rawRole === 'coordinator' || rawRole === 'ec'
                          ? 'event-coordinator'
                          : 'client';
                    const targetPath = state.createdEventId
                      ? `${dashboardUrl}/user/${userType}/events/${encodeURIComponent(state.createdEventId)}${paymentDeclarationId ? '' : '?pay=1'}`
                      : `${dashboardUrl}/user/${userType}/events`;
                    window.location.href = targetPath;
                  }} style={btnPrimary}>
                    View &amp; Confirm in Dashboard <i className="bi bi-arrow-right"></i>
                  </button>
                  <button onClick={() => {
                    const dashboardUrl = (process.env.NEXT_PUBLIC_DASHBOARD_URL || 'https://dashboard.connekyt.com').replace(/\/$/, '');
                    const rawRole = (user?.customerType || 'client').trim().toLowerCase().replace(/_/g, '-');
                    const userType =
                      rawRole === 'photographer' || rawRole === 'videographer'
                        ? 'photographer'
                        : rawRole === 'event-coordinator' || rawRole === 'eventcoordinator' || rawRole === 'coordinator' || rawRole === 'ec'
                          ? 'event-coordinator'
                          : 'client';
                    window.location.href = `${dashboardUrl}/user/${userType}/events`;
                  }} style={btnSecondary}>
                    View All My Events
                  </button>
                </div>
              </div>

            /* ── Availability Gate (shown after a photographer is chosen, before packages) ── */
            ) : state.showAvailabilityGate ? (
              <div>
                <h3 style={{ color: TEXT_PRIMARY, fontSize: 18, fontWeight: 700, margin: '0 0 12px' }}>Pick the day of your event</h3>

                {/* Photographer context card - makes it obvious WHO is being booked for WHAT day */}
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 12,
                  padding: '12px 14px', marginBottom: 14,
                  background: '#f0f5ff', border: '1px solid #dbeafe', borderRadius: 12,
                }}>
                  <div style={{
                    width: 44, height: 44, borderRadius: '50%', flexShrink: 0,
                    background: photographerAvatar ? `url(${photographerAvatar}) center/cover` : 'linear-gradient(135deg,#083A85,#1e5bb7)',
                    color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 18, fontWeight: 700, border: '2px solid #fff',
                    boxShadow: '0 2px 8px rgba(8,58,133,0.2)',
                  }}>
                    {!photographerAvatar && (displayName(selectedPhotographer).charAt(0) || '?').toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, color: '#1e40af', fontWeight: 600, letterSpacing: 0.2 }}>
                      YOU&apos;RE BOOKING
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: TEXT_PRIMARY, lineHeight: 1.3 }}>
                      {photographerDisplayName}
                    </div>
                  </div>
                </div>

                {/* When entering via a preselected photographer the brief
                    (with its Outdoor/Studio switch) is skipped. so if this
                    photographer also offers indoor studio sessions, surface
                    the same choice here. Hidden when they only do outdoor. */}
                {(selectedPhotographer?.packages || []).some(p => p.serviceType === 'STUDIO') && (
                  <ServiceTypeChooser
                    value={state.serviceType}
                    onChange={v => dispatch({ type: 'SET_SERVICE_TYPE', value: v })}
                    style={{ marginBottom: 14 }}
                  />
                )}

                <p style={{ color: TEXT_SECONDARY, fontSize: 13.5, lineHeight: 1.55, margin: '0 0 14px' }}>
                  {isStudio
                    ? <>Pick the day for your studio session with <strong>{photographerDisplayName}</strong>. Days highlighted below are already taken, so choose any available (green) day to continue.</>
                    : <>Pick the day <strong>{photographerDisplayName}</strong> will photograph your event. The days highlighted below are already taken by other bookings, so choose any available (green) day to continue.</>}
                </p>

                {/* Calendar */}
                <div style={{ border: `1px solid ${INPUT_BORDER}`, borderRadius: 12, padding: 10, marginBottom: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                    <button
                      onClick={() => setGateCalendarMonth(prev => {
                        const d = new Date(prev.year, prev.month - 1, 1);
                        return { year: d.getFullYear(), month: d.getMonth() };
                      })}
                      style={{ width: 32, height: 32, borderRadius: '50%', border: `1px solid ${INPUT_BORDER}`, background: '#fff', cursor: 'pointer', color: ACCENT }}
                    >
                      <i className="bi bi-chevron-left"></i>
                    </button>
                    <span style={{ fontSize: 14, fontWeight: 700, color: TEXT_PRIMARY }}>
                      {new Date(gateCalendarMonth.year, gateCalendarMonth.month).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </span>
                    <button
                      onClick={() => setGateCalendarMonth(prev => {
                        const d = new Date(prev.year, prev.month + 1, 1);
                        return { year: d.getFullYear(), month: d.getMonth() };
                      })}
                      style={{ width: 32, height: 32, borderRadius: '50%', border: `1px solid ${INPUT_BORDER}`, background: '#fff', cursor: 'pointer', color: ACCENT }}
                    >
                      <i className="bi bi-chevron-right"></i>
                    </button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 3, marginBottom: 4 }}>
                    {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => (
                      <div key={d} style={{ textAlign: 'center', fontSize: 10, fontWeight: 700, color: '#94a3b8', padding: '2px 0', letterSpacing: '0.04em' }}>{d}</div>
                    ))}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 3 }}>
                    {(() => {
                      const { year, month } = gateCalendarMonth;
                      const firstDay = new Date(year, month, 1).getDay();
                      const daysInMonth = new Date(year, month + 1, 0).getDate();
                      const today = new Date();
                      today.setHours(0, 0, 0, 0);
                      // One entry per date now - no reason priority to resolve.
                      const bookedSet = new Map<string, BookedDate>();
                      selectedPhotoBookedDates.forEach(b => { bookedSet.set(b.date, b); });
                      const cells: React.ReactNode[] = [];
                      for (let i = 0; i < firstDay; i++) cells.push(<div key={`e-${i}`}></div>);
                      for (let day = 1; day <= daysInMonth; day++) {
                        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                        const dateObj = new Date(year, month, day);
                        const isPast = dateObj < today;
                        const booked = bookedSet.get(dateStr);
                        const isSelected = dateStr === gateDate;
                        // One booked state now: any entry = the photographer is
                        // fully booked / unavailable that day. Red, not pickable.
                        const disabled = isPast || !!booked;
                        let bg: string, fg = '#fff', border = '1px solid transparent';
                        let shadow = '';
                        if (isPast) { bg = 'transparent'; fg = '#cbd5e1'; }
                        else if (booked) { bg = '#ef4444'; border = '1px solid #dc2626'; shadow = '0 1px 4px rgba(239,68,68,0.30)'; }
                        else { bg = '#10b981'; border = '1px solid #059669'; shadow = '0 1px 4px rgba(16,185,129,0.25)'; }
                        // Selected: deepen the green + halo ring so the chosen day stands out.
                        if (isSelected && !disabled) {
                          bg = '#059669';
                          fg = '#fff';
                          border = '2px solid #064e3b';
                          shadow = '0 0 0 3px rgba(16,185,129,0.40), 0 4px 12px rgba(5,150,105,0.45)';
                        }
                        let title: string | undefined;
                        if (booked) title = 'Photographer is fully booked';
                        else if (!isPast) title = 'Available';
                        cells.push(
                          <button
                            key={day}
                            type="button"
                            title={title}
                            disabled={disabled}
                            onClick={() => { if (!disabled) setGateDate(dateStr); }}
                            style={{
                              textAlign: 'center', padding: 0, fontSize: 11, fontWeight: 700,
                              color: fg, backgroundColor: bg, borderRadius: 8, aspectRatio: '1',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              cursor: disabled ? 'not-allowed' : 'pointer', border,
                              opacity: isPast ? 0.5 : 1,
                              boxShadow: shadow,
                              fontFamily: 'inherit',
                              transition: 'transform 0.15s, box-shadow 0.15s',
                            }}
                          >
                            {day}
                          </button>
                        );
                      }
                      return cells;
                    })()}
                  </div>
                  <div style={{ display: 'flex', gap: 14, marginTop: 10, paddingTop: 8, borderTop: '1px solid #f1f5f9', fontSize: 10.5, color: '#475569', flexWrap: 'wrap' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }} title="Photographer is free. Click to select"><span style={{ width: 10, height: 10, background: '#10b981', borderRadius: 3 }} />Available</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }} title="Photographer is fully booked or unavailable that day"><span style={{ width: 10, height: 10, background: '#ef4444', borderRadius: 3 }} />Booked</span>
                  </div>
                </div>

                {/* Date input */}
                <div style={{ marginBottom: 12 }}>
                  <label style={{ display: 'block', color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                    Type or pick a date above
                  </label>
                  <input
                    type="date"
                    value={gateDate}
                    onChange={(e) => {
                      const v = e.target.value;
                      setGateDate(v);
                      if (v) {
                        const [yr, mo] = v.split('-').map(Number);
                        if (!isNaN(yr) && !isNaN(mo)) setGateCalendarMonth({ year: yr, month: mo - 1 });
                      }
                    }}
                    min={new Date().toISOString().split('T')[0]}
                    style={inputStyle}
                  />
                  {gateDateConflict && (
                    <div style={{ marginTop: 6, padding: '8px 10px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 6, color: '#b91c1c', fontSize: 12, lineHeight: 1.4 }}>
                      <i className="bi bi-exclamation-triangle-fill" style={{ marginRight: 6 }}></i>
                      {describeConflict(gateDateConflict)} Please pick another day.
                    </div>
                  )}
                  {gateDateIsPast && !gateDateConflict && (
                    <div style={{ marginTop: 6, padding: '8px 10px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 6, color: '#b91c1c', fontSize: 12 }}>
                      <i className="bi bi-exclamation-triangle-fill" style={{ marginRight: 6 }}></i>
                      The event date must be in the future.
                    </div>
                  )}
                </div>

                {/* Confirmation pill - reinforces exactly what's being booked */}
                {gateCanProceed && (
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    padding: '10px 12px', marginBottom: 12,
                    background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: 10,
                    color: '#065f46', fontSize: 13, lineHeight: 1.4,
                  }}>
                    <i className="bi bi-check2-circle" style={{ fontSize: 18, color: '#059669' }}></i>
                    <div>
                      <strong>{photographerDisplayName}</strong> will photograph your event on{' '}
                      <strong>{gateDateLabel}</strong>.
                    </div>
                  </div>
                )}

                <button
                  onClick={confirmAvailability}
                  disabled={!gateCanProceed}
                  style={{ ...btnPrimary, opacity: gateCanProceed ? 1 : 0.55, cursor: gateCanProceed ? 'pointer' : 'not-allowed' }}
                >
                  {gateCanProceed ? 'Continue to choose a package' : 'Pick an available date to continue'}
                  {gateCanProceed && <i className="bi bi-arrow-right"></i>}
                </button>

                <p style={{ color: TEXT_MUTED, fontSize: 11.5, textAlign: 'center', margin: '10px 0 0', lineHeight: 1.5 }}>
                  This date will be used automatically on every remaining step.
                </p>
              </div>

            /* ── Auth inline overlay ── */
            ) : state.showAuthInline ? (
              <div>
                <h3 style={{ color: TEXT_PRIMARY, fontSize: 18, fontWeight: 700, margin: '0 0 4px', textAlign: 'center' }}>
                  {authStep === 'otp' ? 'Verify Email' : authStep === 'signup' ? 'Create Account' : 'Log In'}
                </h3>
                <p style={{ color: TEXT_MUTED, fontSize: 13, textAlign: 'center', margin: '0 0 20px' }}>
                  Sign in to complete your booking
                </p>

                {authError && (
                  <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '10px 14px', marginBottom: 16, color: '#dc2626', fontSize: 13 }}>
                    {authError}
                  </div>
                )}

                {authStep === 'login' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <input type="email" value={loginEmail} onChange={e => setLoginEmail(e.target.value)} placeholder="Email" style={inputStyle} onKeyDown={e => e.key === 'Enter' && handleAuthLogin()} />
                    <div style={{ position: 'relative' }}>
                      <input type={showLoginPassword ? 'text' : 'password'} value={loginPassword} onChange={e => setLoginPassword(e.target.value)} placeholder="Password" style={{ ...inputStyle, width: '100%', paddingRight: 44 }} onKeyDown={e => e.key === 'Enter' && handleAuthLogin()} />
                      <button type="button" onClick={() => setShowLoginPassword(v => !v)} aria-label={showLoginPassword ? 'Hide password' : 'Show password'} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', padding: 6, cursor: 'pointer', color: TEXT_MUTED, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {showLoginPassword ? (
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                        ) : (
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                        )}
                      </button>
                    </div>
                    <button onClick={handleAuthLogin} disabled={authLoading} style={{ ...btnPrimary, opacity: authLoading ? 0.6 : 1 }}>
                      {authLoading ? 'Logging in...' : 'Log In'}
                    </button>
                    <button onClick={() => googleLogin()} disabled={googleLoading} style={{ ...inputStyle, cursor: 'pointer', textAlign: 'center' as const, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                      <svg width="16" height="16" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
                      {googleLoading ? 'Connecting...' : 'Continue with Google'}
                    </button>
                    <p style={{ color: TEXT_MUTED, fontSize: 13, textAlign: 'center', margin: 0 }}>
                      No account? <button onClick={() => { setAuthStep('signup'); setAuthError(''); }} style={{ background: 'none', border: 'none', color: ACCENT, cursor: 'pointer', fontSize: 13, fontWeight: 600, padding: 0 }}>Sign Up</button>
                    </p>
                  </div>
                )}

                {authStep === 'signup' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'flex', gap: 10 }}>
                      <input type="text" value={signupFirst} onChange={e => setSignupFirst(e.target.value)} placeholder="First name" style={inputStyle} />
                      <input type="text" value={signupLast} onChange={e => setSignupLast(e.target.value)} placeholder="Last name" style={inputStyle} />
                    </div>
                    <input type="email" value={signupEmail} onChange={e => setSignupEmail(e.target.value)} placeholder="Email" style={inputStyle} />
                    <InternationalPhoneInput onChange={setSignupPhoneVal} disabled={authLoading} ariaLabel="Phone number" />
                    <div style={{ position: 'relative' }}>
                      <input type={showSignupPassword ? 'text' : 'password'} value={signupPassword} onChange={e => setSignupPassword(e.target.value)} placeholder="Password" style={{ ...inputStyle, width: '100%', paddingRight: 44 }} onKeyDown={e => e.key === 'Enter' && handleAuthSignup()} />
                      <button type="button" onClick={() => setShowSignupPassword(v => !v)} aria-label={showSignupPassword ? 'Hide password' : 'Show password'} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', padding: 6, cursor: 'pointer', color: TEXT_MUTED, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {showSignupPassword ? (
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                        ) : (
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                        )}
                      </button>
                    </div>
                    <button onClick={handleAuthSignup} disabled={authLoading} style={{ ...btnPrimary, opacity: authLoading ? 0.6 : 1 }}>
                      {authLoading ? 'Creating account...' : 'Sign Up'}
                    </button>
                    <p style={{ color: TEXT_MUTED, fontSize: 13, textAlign: 'center', margin: 0 }}>
                      Already have an account? <button onClick={() => { setAuthStep('login'); setAuthError(''); }} style={{ background: 'none', border: 'none', color: ACCENT, cursor: 'pointer', fontSize: 13, fontWeight: 600, padding: 0 }}>Log In</button>
                    </p>
                  </div>
                )}

                {authStep === 'otp' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <p style={{ color: TEXT_SECONDARY, fontSize: 13, margin: 0 }}>Enter the verification code sent to {otpEmail}</p>
                    {otpResend.notice && <p role="status" style={{ color: TEXT_SECONDARY, fontSize: 13, margin: 0 }}>{otpResend.notice}</p>}
                    {otpResend.error && <p role="alert" style={{ color: '#dc2626', fontSize: 13, margin: 0 }}>{otpResend.error}</p>}
                    <OtpInput
                      id="booking-code"
                      value={otpValue}
                      onChange={(v) => { setOtpValue(v); otpRefusal.clear(); }}
                      onComplete={(c) => { void handleAuthOtp(c); }}
                      error={otpRefusal.error}
                      hint={otpRefusal.hint}
                      busy={authLoading}
                      disabled={otpRefusal.locked}
                      shakeKey={otpRefusal.shakeKey}
                      colors={{ border: INPUT_BORDER, bg: '#ffffff', text: TEXT_PRIMARY, muted: TEXT_SECONDARY }}
                    />
                    <button onClick={() => handleAuthOtp()} disabled={authLoading || otpRefusal.locked || otpValue.length < 6} style={{ ...btnPrimary, opacity: authLoading || otpValue.length < 6 ? 0.6 : 1 }}>
                      {authLoading ? 'Verifying...' : 'Verify & Continue'}
                    </button>
                    <button type="button" onClick={() => otpResend.resend(otpCustomerId)} disabled={otpResend.sending || otpResend.secondsLeft > 0} style={{ background: 'none', border: 'none', color: TEXT_SECONDARY, fontSize: 13, cursor: otpResend.sending || otpResend.secondsLeft > 0 ? 'not-allowed' : 'pointer', textDecoration: 'underline', padding: '4px 0' }}>
                      {otpResend.sending ? 'Sending...' : otpResend.secondsLeft > 0 ? `Didn't get it? Resend in ${otpResend.secondsLeft}s` : "Didn't get it? Resend code"}
                    </button>
                  </div>
                )}
              </div>

            /* ── SLIDE 0: Quick Brief ── */
            ) : state.currentSlide === 0 ? (
              <div>
                <h3 style={{ color: TEXT_PRIMARY, fontSize: 20, fontWeight: 700, margin: '0 0 4px' }}>
                  {isStudio ? 'Book an indoor session' : 'Tell us about your event'}
                </h3>
                <p style={{ color: TEXT_MUTED, fontSize: 13, margin: '0 0 16px' }}>
                  {isStudio
                    ? 'Indoor photo/video shoot at the photographer’s studio'
                    : 'We’ll find the best photographers for you'}
                </p>

                {/* Service-type chooser. Indoor (studio) vs Outdoor (event flow). */}
                <ServiceTypeChooser
                  value={state.serviceType}
                  onChange={v => dispatch({ type: 'SET_SERVICE_TYPE', value: v })}
                  style={{ marginBottom: 18 }}
                />

                {briefError && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '10px 14px', marginBottom: 14, color: '#dc2626', fontSize: 13 }}>{briefError}</div>}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    <label style={{ display: 'block', color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Event Date *</label>
                    <input type="date" value={briefDate} onChange={e => setBriefDate(e.target.value)} min={new Date().toISOString().split('T')[0]} style={inputStyle} />
                  </div>
                  {isStudio ? (
                    <div style={{ background: '#eff6ff', border: `1px solid ${INPUT_BORDER}`, borderRadius: 10, padding: '11px 14px', display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                      <i className="bi bi-info-circle" style={{ color: ACCENT, fontSize: 14, marginTop: 1 }} />
                      <span style={{ color: TEXT_SECONDARY, fontSize: 12.5, lineHeight: 1.5 }}>
                        The shoot takes place at the photographer&apos;s studio, and you&apos;ll see their address before you confirm.
                      </span>
                    </div>
                  ) : (
                    <div style={{ position: 'relative' }}>
                      <label style={{ display: 'block', color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Event Location *</label>
                      <input
                        type="text"
                        value={briefLocation}
                        onFocus={() => setBriefLocFocused(true)}
                        onBlur={() => setTimeout(() => setBriefLocFocused(false), 200)}
                        onChange={e => setBriefLocation(e.target.value)}
                        placeholder="Type to search venue or area (e.g. Kigali Convention Centre)"
                        style={inputStyle}
                      />
                      {briefLocFocused && briefLocation.trim().length > 0 && briefLocSuggestions.length > 0 && (
                        <div style={{ marginTop: 6, borderRadius: 12, border: `1px solid ${INPUT_BORDER}`, background: '#ffffff', boxShadow: '0 12px 28px rgba(0,0,0,0.14)', overflow: 'hidden', zIndex: 30 }}>
                          {briefLocSuggestions.map((loc: LocationSuggestion, idx: number) => {
                            const isFirst = idx === 0;
                            return (
                              <button
                                key={loc.id}
                                type="button"
                                onMouseDown={e => e.preventDefault()}
                                onClick={() => {
                                  setBriefLocation(`${loc.title}${loc.subtitle ? `, ${loc.subtitle}` : ''}`);
                                  setBriefLocFocused(false);
                                }}
                                style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', border: 'none', borderBottom: `1px solid ${INPUT_BORDER}`, background: 'transparent', textAlign: 'left', cursor: 'pointer' }}
                              >
                                <i className={`bi ${isFirst ? 'bi-stars' : 'bi-geo-alt-fill'}`} style={{ color: isFirst ? ACCENT : '#F20C8F' }} />
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div style={{ fontSize: 13, fontWeight: 700, color: TEXT_PRIMARY }}>{loc.title}</div>
                                  <div style={{ fontSize: 11.5, color: TEXT_MUTED }}>{loc.subtitle}</div>
                                </div>
                                <span style={{ padding: '2px 8px', borderRadius: 999, fontSize: 10.5, fontWeight: 800, background: isFirst ? 'rgba(8,58,133,0.10)' : 'rgba(242,12,143,0.10)', color: isFirst ? ACCENT : '#F20C8F' }}>
                                  {isFirst ? 'Suggestion' : 'Google Maps'}
                                </span>
                              </button>
                            );
                          })}
                          {loadingBriefLocGoogle && (
                            <div style={{ padding: '6px 12px', fontSize: 11.5, color: TEXT_MUTED }}>Searching Google Maps...</div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                  <div>
                    <label style={{ display: 'block', color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Budget Range</label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <CurrencySelect
                        value={briefCurrency}
                        onChange={setBriefCurrency}
                        options={
                          currencies.length > 0
                            ? currencies.map(c => ({ id: c.id, code: (c.code || c.symbol || '') }))
                            : [{ id: 'RWF', code: 'RWF' }]
                        }
                      />
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        value={briefBudgetMin || ''}
                        onChange={e => {
                          const v = e.target.value;
                          setBriefBudgetMin(v === '' ? 0 : Math.max(0, parseInt(v, 10) || 0));
                        }}
                        placeholder="Min"
                        style={{ ...inputStyle, flex: 1 }}
                      />
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        value={briefBudgetMax || ''}
                        onChange={e => {
                          const v = e.target.value;
                          setBriefBudgetMax(v === '' ? 0 : Math.max(0, parseInt(v, 10) || 0));
                        }}
                        placeholder="Max"
                        style={{ ...inputStyle, flex: 1 }}
                      />
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, marginBottom: 8 }}>What&apos;s important to you?</label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {INCLUSIVITY_OPTIONS.map(opt => {
                        const sel = briefPrefs.includes(opt);
                        return (
                          <button key={opt} onClick={() => setBriefPrefs(prev => sel ? prev.filter(p => p !== opt) : [...prev, opt])} style={{
                            padding: '8px 14px', borderRadius: 20, fontSize: 13, fontWeight: 500, cursor: 'pointer',
                            background: sel ? `linear-gradient(135deg, ${ACCENT}, ${ACCENT_DARK})` : '#f9fafb',
                            border: sel ? 'none' : `1px solid ${INPUT_BORDER}`, color: sel ? '#fff' : TEXT_SECONDARY,
                            transition: 'all 0.2s',
                          }}>
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <button onClick={handleBriefNext} style={{ ...btnPrimary, marginTop: 8 }}>
                    {isStudio ? 'Find studio photographers' : 'Get Best For You'} <i className="bi bi-arrow-right"></i>
                  </button>
                </div>
              </div>

            /* ── SLIDE 1: Best Matches ── */
            ) : state.currentSlide === 1 ? (
              <div>
                <div style={{ marginBottom: 16 }}>
                  <h3 style={{ color: TEXT_PRIMARY, fontSize: 18, fontWeight: 700, margin: 0 }}>Best Matches</h3>
                  <p style={{ color: TEXT_MUTED, fontSize: 12, margin: 0 }}>{filteredPhotographers.length} photographer{filteredPhotographers.length !== 1 ? 's' : ''} found</p>
                </div>

                {photographersLoading ? (
                  <div style={{ textAlign: 'center', padding: 40 }}>
                    <div style={{ width: 32, height: 32, border: '3px solid #e5e7eb', borderTopColor: ACCENT, borderRadius: '50%', animation: 'bwSpin 0.8s linear infinite', margin: '0 auto 12px' }} />
                    <p style={{ color: TEXT_MUTED, fontSize: 13 }}>Finding photographers...</p>
                  </div>
                ) : filteredPhotographers.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 40 }}>
                    <i className="bi bi-camera" style={{ fontSize: 36, color: TEXT_MUTED }}></i>
                    <p style={{ color: TEXT_SECONDARY, fontSize: 14, marginTop: 12 }}>No photographers match your criteria.</p>
                    <button onClick={() => dispatch({ type: 'SET_SLIDE', slide: 0 })} style={{ ...btnSecondary, marginTop: 12 }}>Adjust Criteria</button>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
                    {filteredPhotographers.map(p => {
                      const img = getProfileImg(p);
                      const minPrice = p.packages && p.packages.length > 0
                        ? Math.min(...p.packages.map(pk => pk.price || 0))
                        : null;
                      return (
                        <div key={p.id} style={{
                          background: '#f9fafb', border: `1px solid ${INPUT_BORDER}`,
                          borderRadius: 14, padding: 16, transition: 'border-color 0.2s',
                        }}>
                          <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
                            <div style={{ width: 48, height: 48, borderRadius: '50%', background: '#e5e7eb', overflow: 'hidden', flexShrink: 0 }}>
                              {img && <img src={img} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <p style={{ color: TEXT_PRIMARY, fontSize: 14, fontWeight: 600, margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {displayName(p)}
                              </p>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                                <i className="bi bi-star-fill" style={{ color: '#FBBF24', fontSize: 11 }}></i>
                                <span style={{ color: TEXT_MUTED, fontSize: 12 }}>{p.rating?.toFixed(1) || '-'}</span>
                                {p.city && <span style={{ color: TEXT_MUTED, fontSize: 12 }}> · {p.city}</span>}
                              </div>
                              {(() => {
                                // Pricing shown in the card switches with the
                                // service mode: outdoor → minimum across the
                                // photographer's outdoor packages; studio →
                                // minimum across their studio packages. Each
                                // is null when the photographer has no
                                // packages of that kind.
                                const relevantPkgs = (p.packages || []).filter(pk =>
                                  isStudio ? pk.serviceType === 'STUDIO' : (pk.serviceType ?? 'OUTDOOR') !== 'STUDIO'
                                );
                                if (relevantPkgs.length === 0) return null;
                                const min = Math.min(...relevantPkgs.map(pk => pk.price || 0));
                                const cur = relevantPkgs[0]?.currencyAbbreviation || '';
                                return (
                                  <p style={{ color: ACCENT, fontSize: 12, fontWeight: 600, margin: '4px 0 0' }}>
                                    {isStudio ? 'Indoor · ' : ''}From {min.toLocaleString()} {cur}
                                  </p>
                                );
                              })()}
                            </div>
                          </div>
                          <button onClick={() => isStudio
                              ? dispatch({ type: 'SET_SELECTED_PHOTOGRAPHER', id: p.id })
                              : handleViewProfile(p.id)} style={{
                            width: '100%', padding: '10px 0',
                            background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT_DARK})`,
                            border: 'none', borderRadius: 10, color: '#fff',
                            fontSize: 13, fontWeight: 700, cursor: 'pointer',
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                            boxShadow: '0 8px 18px -8px rgba(8,58,133,0.55)',
                            fontFamily: 'inherit',
                          }}>
                            {isStudio ? 'Select for indoor' : 'View Profile'} <i className="bi bi-arrow-right"></i>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

            /* ── SLIDE 2: Package Selection ── */
            ) : state.currentSlide === 2 ? (
              <div>
                <h3 style={{ color: TEXT_PRIMARY, fontSize: 18, fontWeight: 700, margin: '0 0 16px' }}>
                  {isStudio ? 'Select an Indoor Package' : 'Select a Package'}
                </h3>

                {packagesLoading ? (
                  <div style={{ textAlign: 'center', padding: 40 }}>
                    <div style={{ width: 32, height: 32, border: '3px solid #e5e7eb', borderTopColor: ACCENT, borderRadius: '50%', animation: 'bwSpin 0.8s linear infinite', margin: '0 auto' }} />
                  </div>
                ) : visiblePackages.length === 0 ? (
                  <p style={{ color: TEXT_SECONDARY, fontSize: 14, textAlign: 'center', padding: 40 }}>
                    {isStudio
                      ? 'This photographer doesn’t offer indoor studio packages yet.'
                      : 'No packages available for this photographer.'}
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {sortedPackages.map(pkg => {
                      const color = tierColors[pkg.packageName] || ACCENT;
                      const isSelected = state.selectedPackageId === pkg.id;
                      return (
                        <div key={pkg.id} style={{
                          background: isSelected ? '#eff6ff' : '#f9fafb',
                          border: `1px solid ${isSelected ? ACCENT : INPUT_BORDER}`, borderRadius: 14, padding: 18,
                          cursor: 'pointer', transition: 'all 0.2s',
                        }} onClick={() => handleSelectPackage(pkg.id)}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span style={{ padding: '3px 10px', borderRadius: 12, fontSize: 11, fontWeight: 700, color: '#fff', background: color }}>
                                {pkg.packageName}
                              </span>
                              {pkg.hasLiveStream && <span style={{ fontSize: 11, color: '#ef4444' }}><i className="bi bi-broadcast"></i> Live</span>}
                            </div>
                            <span style={{ color: TEXT_PRIMARY, fontSize: 18, fontWeight: 700 }}>
                              {pkg.currencySymbol || pkg.currencyAbbreviation || ''}{pkg.price.toLocaleString()}
                            </span>
                          </div>

                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', marginBottom: 10, fontSize: 12, color: TEXT_SECONDARY }}>
                            <span><i className="bi bi-clock" style={{ marginRight: 4 }}></i>{pkg.durationHours}h</span>
                            {pkg.includedPhotos && <span><i className="bi bi-image" style={{ marginRight: 4 }}></i>{pkg.includedPhotos} photos</span>}
                            {pkg.includedVideos && <span><i className="bi bi-camera-video" style={{ marginRight: 4 }}></i>{pkg.includedVideos} videos</span>}
                            {pkg.deliveryDays ? <span><i className="bi bi-calendar-check" style={{ marginRight: 4 }}></i>{pkg.deliveryDays === 1 ? '1-day' : `${pkg.deliveryDays}-days`} delivery</span> : null}
                          </div>

                          {pkg.features?.length > 0 && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', fontSize: 12 }}>
                              {pkg.features.sort((a, b) => a.displayOrder - b.displayOrder).slice(0, 6).map((f, fi) => (
                                <span key={fi} style={{ color: f.isIncluded ? '#10b981' : TEXT_MUTED }}>
                                  <i className={`bi bi-${f.isIncluded ? 'check' : 'x'}`} style={{ marginRight: 3 }}></i>
                                  {f.featureName}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {/*
                      Custom Package - escape hatch for clients whose ask
                      doesn't fit any of the pre-defined tiers. Filling and
                      submitting bypasses the rest of the wizard and ships
                      the client to the dashboard inbox to negotiate with
                      the photographer directly. Auth is gated the same way
                      the milestone step gates: SHOW_AUTH flips, the inline
                      auth flow takes over, and once it closes we auto-fire
                      the request via customPendingAfterAuth.
                    */}
                    {(() => {
                      const currencyAbbr = packages[0]?.currencyAbbreviation || 'RWF';
                      const PINK = '#F20C8F';
                      const fieldLabelStyle: React.CSSProperties = {
                        display: 'block',
                        color: PINK,
                        fontSize: 11,
                        fontWeight: 700,
                        letterSpacing: '0.08em',
                        textTransform: 'uppercase',
                        marginBottom: 7,
                      };
                      const customInputStyle: React.CSSProperties = {
                        ...inputStyle,
                        background: '#fff',
                        border: `1.5px solid ${INPUT_BORDER}`,
                        borderRadius: 11,
                        padding: '11px 14px',
                        transition: 'border-color 0.15s, box-shadow 0.15s',
                      };
                      const focusOn = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                        e.currentTarget.style.borderColor = PINK;
                        e.currentTarget.style.boxShadow = '0 0 0 3px rgba(242,12,143,0.12)';
                      };
                      const focusOff = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                        e.currentTarget.style.borderColor = INPUT_BORDER;
                        e.currentTarget.style.boxShadow = 'none';
                      };
                      return (
                        <div style={{
                          position: 'relative',
                          background: customOpen
                            ? 'linear-gradient(135deg, rgba(8,58,133,0.04) 0%, rgba(242,12,143,0.05) 100%)'
                            : '#ffffff',
                          border: customOpen
                            ? `1.5px solid ${PINK}`
                            : `1.5px solid ${INPUT_BORDER}`,
                          borderRadius: 14,
                          padding: 18,
                          overflow: 'hidden',
                          boxShadow: customOpen
                            ? '0 10px 28px -10px rgba(242,12,143,0.30)'
                            : 'none',
                          transition: 'border-color 0.18s, background 0.18s, box-shadow 0.18s',
                        }}>
                          {/* Brand top stripe (only when open) */}
                          {customOpen && (
                            <span aria-hidden style={{
                              position: 'absolute', top: 0, left: 0, right: 0, height: 2,
                              background: 'linear-gradient(90deg, #083A85 0%, #F20C8F 100%)',
                            }} />
                          )}

                          <button
                            type="button"
                            onClick={() => setCustomOpen(o => !o)}
                            aria-expanded={customOpen}
                            style={{
                              width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                              gap: 12, background: 'transparent', border: 'none', cursor: 'pointer', padding: 0,
                              textAlign: 'left',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flex: 1, minWidth: 0 }}>
                              {/* Gradient-ring icon tile */}
                              <div style={{
                                flexShrink: 0,
                                width: 38, height: 38,
                                borderRadius: 11,
                                padding: 2,
                                background: 'linear-gradient(135deg, #083A85 0%, #F20C8F 130%)',
                                boxShadow: '0 6px 14px -4px rgba(242,12,143,0.28)',
                              }}>
                                <div style={{
                                  width: '100%', height: '100%',
                                  borderRadius: 9,
                                  background: '#fff',
                                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                                }}>
                                  <i className="bi bi-sliders" style={{ fontSize: 16, color: PINK }} />
                                </div>
                              </div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{
                                  fontSize: 10.5, fontWeight: 700,
                                  color: PINK, letterSpacing: '0.08em', textTransform: 'uppercase',
                                  marginBottom: 2,
                                }}>Custom Package</div>
                                <div style={{ color: TEXT_PRIMARY, fontSize: 15.5, fontWeight: 800, letterSpacing: '-0.01em', marginBottom: 4 }}>
                                  None of these fit? Propose your own.
                                </div>
                                <p style={{ color: TEXT_MUTED, fontSize: 12.5, margin: 0, lineHeight: 1.45 }}>
                                  Tell the photographer your budget and what you need, and you&apos;ll continue the conversation in your inbox.
                                </p>
                              </div>
                            </div>
                            <i className={`bi bi-chevron-${customOpen ? 'up' : 'down'}`} style={{
                              color: customOpen ? PINK : TEXT_SECONDARY,
                              fontSize: 16,
                              flexShrink: 0,
                              transition: 'transform 0.2s, color 0.2s',
                            }} />
                          </button>

                          {customOpen && (
                            <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
                              <div>
                                <label style={fieldLabelStyle}>
                                  Your proposed budget ({currencyAbbr})
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  value={customPrice || ''}
                                  onChange={e => setCustomPrice(parseInt(e.target.value) || 0)}
                                  placeholder="e.g. 4500000"
                                  style={customInputStyle}
                                  onFocus={focusOn}
                                  onBlur={focusOff}
                                />
                              </div>
                              <div style={{ display: 'flex', gap: 12 }}>
                                <div style={{ flex: 1 }}>
                                  <label style={fieldLabelStyle}>
                                    Photos
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    value={customPhotos || ''}
                                    onChange={e => setCustomPhotos(parseInt(e.target.value) || 0)}
                                    placeholder="e.g. 150"
                                    style={customInputStyle}
                                    onFocus={focusOn}
                                    onBlur={focusOff}
                                  />
                                </div>
                                <div style={{ flex: 1 }}>
                                  <label style={fieldLabelStyle}>
                                    Videos
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    value={customVideos || ''}
                                    onChange={e => setCustomVideos(parseInt(e.target.value) || 0)}
                                    placeholder="e.g. 50"
                                    style={customInputStyle}
                                    onFocus={focusOn}
                                    onBlur={focusOff}
                                  />
                                </div>
                              </div>
                              <div>
                                <label style={fieldLabelStyle}>
                                  Notes (optional)
                                </label>
                                <textarea
                                  rows={3}
                                  value={customNotes}
                                  onChange={e => setCustomNotes(e.target.value)}
                                  placeholder="Wedding date, location, anything else the photographer should know…"
                                  style={{ ...customInputStyle, resize: 'vertical', minHeight: 78, fontFamily: 'inherit', lineHeight: 1.5 }}
                                  onFocus={focusOn}
                                  onBlur={focusOff}
                                />
                              </div>
                              {customError && (
                                <div style={{
                                  display: 'flex', alignItems: 'flex-start', gap: 8,
                                  padding: '8px 12px',
                                  background: '#FEF2F2',
                                  border: '1px solid #FECACA',
                                  borderRadius: 10,
                                  color: '#DC2626',
                                  fontSize: 12.5,
                                }}>
                                  <i className="bi bi-exclamation-circle-fill" style={{ fontSize: 13, marginTop: 1, flexShrink: 0 }} />
                                  <span>{customError}</span>
                                </div>
                              )}
                              <button
                                type="button"
                                disabled={customSubmitting}
                                onClick={handleCustomPackageSubmit}
                                style={{
                                  ...btnPrimary,
                                  marginTop: 6,
                                  background: 'linear-gradient(135deg, #083A85 0%, #F20C8F 130%)',
                                  boxShadow: customSubmitting ? 'none' : '0 8px 22px -6px rgba(242,12,143,0.42)',
                                  opacity: customSubmitting ? 0.7 : 1,
                                  cursor: customSubmitting ? 'wait' : 'pointer',
                                  border: 'none',
                                  borderRadius: 12,
                                  padding: '12px 16px',
                                  fontSize: 14.5,
                                  fontWeight: 700,
                                  letterSpacing: '-0.005em',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: 8,
                                  transition: 'transform 0.15s, box-shadow 0.15s',
                                }}
                                onMouseEnter={(e) => {
                                  if (!customSubmitting) {
                                    e.currentTarget.style.transform = 'translateY(-1px)';
                                    e.currentTarget.style.boxShadow = '0 12px 28px -6px rgba(242,12,143,0.55)';
                                  }
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.transform = 'translateY(0)';
                                  e.currentTarget.style.boxShadow = customSubmitting ? 'none' : '0 8px 22px -6px rgba(242,12,143,0.42)';
                                }}
                              >
                                {customSubmitting ? (
                                  <>Sending&hellip;</>
                                ) : (
                                  <>
                                    <i className="bi bi-chat-quote-fill"></i>
                                    Start negotiation with photographer
                                    <i className="bi bi-arrow-right"></i>
                                  </>
                                )}
                              </button>
                              <p style={{
                                color: TEXT_MUTED, fontSize: 11.5, margin: '4px 0 0',
                                textAlign: 'center',
                                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                              }}>
                                <i className="bi bi-info-circle-fill" style={{ fontSize: 10, color: PINK }} />
                                You&apos;ll be signed in if you aren&apos;t already, then redirected to your inbox.
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Extras - revealed once a package is picked, so users can add media before continuing */}
                    {state.selectedPackageId && selectedPkg && (
                      <div style={{ background: '#f9fafb', border: `1px solid ${INPUT_BORDER}`, borderRadius: 14, padding: 16 }}>
                        <p style={{ color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, margin: '0 0 4px' }}>Add Extras</p>
                        <p style={{ color: TEXT_MUTED, fontSize: 12, margin: '0 0 10px' }}>
                          Need more photos or videos than what the package includes? Add them here. Optional.
                        </p>
                        {(selectedPkg.extraPhotoPrice || selectedPkg.extraVideoPrice) ? (
                          <div style={{ display: 'flex', gap: 12 }}>
                            {selectedPkg.extraPhotoPrice ? (
                              <div style={{ flex: 1 }}>
                                <label style={{ color: TEXT_MUTED, fontSize: 12, display: 'block', marginBottom: 4 }}>Extra Photos ({selectedPkg.currencyAbbreviation || ''}{selectedPkg.extraPhotoPrice}/ea)</label>
                                <input type="number" min={0} value={extraPhotos || ''} onChange={e => setExtraPhotos(parseInt(e.target.value) || 0)} placeholder="0" style={inputStyle} />
                              </div>
                            ) : null}
                            {selectedPkg.extraVideoPrice ? (
                              <div style={{ flex: 1 }}>
                                <label style={{ color: TEXT_MUTED, fontSize: 12, display: 'block', marginBottom: 4 }}>Extra Videos ({selectedPkg.currencyAbbreviation || ''}{selectedPkg.extraVideoPrice}/ea)</label>
                                <input type="number" min={0} value={extraVideos || ''} onChange={e => setExtraVideos(parseInt(e.target.value) || 0)} placeholder="0" style={inputStyle} />
                              </div>
                            ) : null}
                          </div>
                        ) : (
                          <p style={{ color: TEXT_MUTED, fontSize: 12, margin: '4px 0 0', fontStyle: 'italic' }}>
                            This package doesn’t offer add-on photos or videos.
                          </p>
                        )}
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, paddingTop: 12, borderTop: '1px solid #e5e7eb' }}>
                          <span style={{ color: TEXT_SECONDARY, fontSize: 14, fontWeight: 600 }}>Total</span>
                          <span style={{ color: TEXT_PRIMARY, fontSize: 18, fontWeight: 700 }}>{currencySymbol}{totalPrice.toLocaleString()}</span>
                        </div>
                        <button onClick={handlePackageContinue} style={{ ...btnPrimary, marginTop: 14 }}>
                          Continue to payment plan <i className="bi bi-arrow-right"></i>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

            /* ── SLIDE 3: Payment Milestone ── */
            ) : state.currentSlide === 3 ? (
              <div>
                <h3 style={{ color: TEXT_PRIMARY, fontSize: 18, fontWeight: 700, margin: '0 0 16px' }}>Payment Plan</h3>

                <div style={{
                  padding: '16px 20px', borderRadius: 16,
                  background: 'linear-gradient(180deg, #f8fafc 0%, #eff6ff 100%)',
                  border: '1px solid #dbeafe', textAlign: 'center', marginBottom: 16,
                  boxShadow: '0 4px 12px rgba(8, 58, 133, 0.04)',
                }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 10px', borderRadius: 999, background: '#dbeafe', color: ACCENT, fontSize: 11, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 6 }}>
                    <i className="bi bi-tag-fill" style={{ fontSize: 10 }}></i> Package Total
                  </div>
                  <div style={{ color: TEXT_PRIMARY, fontSize: 30, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.1 }}>
                    {fmtLive(effectiveTotal)}
                  </div>
                </div>
                {/* Currency preview panel - same selector that controls the
                    entire Payment Plan step's amount displays (total +
                    milestone rows below). Display-only; submit still goes
                    through XentriPay in the original paymentCurrencyCode. */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 18 }}>
                  <PaymentCurrencyPreview
                    fromCurrency={(paymentCurrencyCode || 'RWF') as CurrencyCode}
                    defaultCurrency={displayCurrency}
                    onCurrencyChange={setDisplayCurrency}
                    amounts={[{ label: 'Total Amount', amount: effectiveTotal }]}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 22 }}>
                  {([
                    { key: 'half' as const, label: '50% Deposit', desc: '50% now, 50% before the event date', badge: 'Standard' },
                    { key: 'seventy' as const, label: '70% Deposit', desc: '70% now, 30% before the event date' },
                    { key: 'full' as const, label: '100% Upfront', desc: 'Pay everything now, zero balance due later' },
                  ]).map(opt => {
                    const sel = milestoneOption === opt.key;
                    return (
                      <button key={opt.key} onClick={() => setMilestoneOption(opt.key)} style={{
                        padding: '14px 16px', background: sel ? 'linear-gradient(180deg, #eff6ff 0%, #ffffff 100%)' : '#f9fafb',
                        border: `1.5px solid ${sel ? ACCENT : INPUT_BORDER}`, borderRadius: 14,
                        cursor: 'pointer', textAlign: 'left' as const, display: 'flex', alignItems: 'center', gap: 12,
                        boxShadow: sel ? '0 4px 14px -3px rgba(8, 58, 133, 0.18)' : 'none',
                        transition: 'all 0.18s ease',
                      }}>
                        <div style={{
                          width: 22, height: 22, borderRadius: '50%',
                          border: `2px solid ${sel ? ACCENT : INPUT_BORDER}`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                          background: sel ? ACCENT : '#ffffff',
                        }}>
                          {sel && <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#ffffff' }} />}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <p style={{ color: TEXT_PRIMARY, fontSize: 14.5, fontWeight: 700, margin: 0 }}>{opt.label}</p>
                            {opt.badge && (
                              <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 999, background: '#dbeafe', color: ACCENT }}>
                                {opt.badge}
                              </span>
                            )}
                          </div>
                          <p style={{ color: TEXT_MUTED, fontSize: 12, margin: '2px 0 0' }}>{opt.desc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Milestone preview */}
                <div style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 12, padding: 16, marginBottom: 20 }}>
                  {computeMilestones(milestoneOption).milestones.map((m, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: i < computeMilestones(milestoneOption).milestones.length - 1 ? '1px solid #e5e7eb' : 'none' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 8, height: 8, borderRadius: '50%', background: i === 0 ? ACCENT : TEXT_MUTED }} />
                        <span style={{ color: TEXT_SECONDARY, fontSize: 13 }}>{m.label}</span>
                      </div>
                      <span style={{ color: TEXT_PRIMARY, fontSize: 14, fontWeight: 600 }}>{fmtLive(m.amount)}</span>
                    </div>
                  ))}
                </div>

                {/* Escrow / buyer-protection notice. Many users assume the
                    deposit goes straight to the photographer; make it explicit
                    that Connekyt holds it and only releases after the event. */}
                <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', background: '#f0f5ff', border: '1px solid #dbeafe', borderRadius: 12, padding: '12px 14px', marginBottom: 20 }}>
                  <i className="bi bi-shield-lock-fill" style={{ color: ACCENT, fontSize: 18, marginTop: 1, flexShrink: 0 }}></i>
                  <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5, color: TEXT_SECONDARY }}>
                    <strong style={{ color: TEXT_PRIMARY }}>Your money is protected.</strong> This payment is held securely by Connekyt, not paid to the photographer directly. We release it to them only after your event is delivered, so you&apos;re covered if anything goes wrong.
                  </p>
                </div>

                <button onClick={handleMilestoneNext} style={btnPrimary}>
                  Continue to Event Details <i className="bi bi-arrow-right"></i>
                </button>
              </div>

            /* ── SLIDE 4: Event Details ── */
            ) : state.currentSlide === 4 ? (
              <div>
                <h3 style={{ color: TEXT_PRIMARY, fontSize: 18, fontWeight: 700, margin: '0 0 16px' }}>Event Details</h3>

                {evtError && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '10px 14px', marginBottom: 14, color: '#dc2626', fontSize: 13 }}>{evtError}</div>}
                {submitError && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '10px 14px', marginBottom: 14, color: '#dc2626', fontSize: 13 }}>{submitError}</div>}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {/* Locked event-date summary - the date was chosen on the Availability step */}
                  {(() => {
                    const lockedDate = state.quickBrief?.eventDate || evtDate;
                    if (!lockedDate) return null;
                    const [yr, mo, da] = lockedDate.split('-').map(Number);
                    const friendly = !isNaN(yr) ? new Date(yr, mo - 1, da).toLocaleDateString('en-US', {
                      weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
                    }) : lockedDate;
                    return (
                      <div>
                        <label style={{ display: 'block', color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Event Date</label>
                        <div style={{
                          display: 'flex', alignItems: 'center', gap: 10,
                          padding: '10px 12px', background: '#f0f5ff',
                          border: '1px solid #dbeafe', borderRadius: 9,
                          color: TEXT_PRIMARY, fontSize: 14,
                        }}>
                          <i className="bi bi-calendar-check-fill" style={{ color: ACCENT, fontSize: 16 }}></i>
                          <span style={{ flex: 1 }}>
                            <strong>{friendly}</strong>
                          </span>
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', gap: 4,
                            color: '#6b7280', fontSize: 11, fontWeight: 600,
                          }}>
                            <i className="bi bi-lock-fill"></i> Locked
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (!state.selectedPhotographerId) return;
                              dispatch({ type: 'SHOW_AVAILABILITY_GATE', id: state.selectedPhotographerId });
                            }}
                            style={{
                              background: 'transparent', border: 'none',
                              color: ACCENT, fontSize: 12, fontWeight: 700,
                              cursor: 'pointer', padding: '4px 6px', textDecoration: 'underline',
                            }}
                          >
                            Change
                          </button>
                        </div>
                        <p style={{ color: TEXT_MUTED, fontSize: 11.5, margin: '6px 0 0' }}>
                          You picked this date on the availability step. Use “Change” to open the calendar again.
                        </p>
                      </div>
                    );
                  })()}

                  {/* Location - only when Quick Brief was skipped (preselected-photographer flow) */}
                  {!state.quickBrief && (
                    <div>
                      <label style={{ display: 'block', color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Event Location *</label>
                      <input type="text" value={evtLocation} onChange={e => setEvtLocation(e.target.value)} placeholder="e.g. Kigali, Rwanda" style={inputStyle} />
                    </div>
                  )}
                  <div>
                    <label style={{ display: 'block', color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Event Title *</label>
                    <input type="text" value={evtTitle} onChange={e => setEvtTitle(e.target.value)} placeholder="e.g. Sarah & John's Wedding" style={inputStyle} />
                  </div>
                  <div>
                    <label style={{ display: 'block', color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Event Type</label>
                    <select value={evtType} onChange={e => setEvtType(e.target.value)} style={inputStyle}>
                      <option value="">Select type</option>
                      {eventTypes.map(t => <option key={t.id} value={t.name}>{t.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Description</label>
                    <textarea value={evtDescription} onChange={e => setEvtDescription(e.target.value)} placeholder="Tell the photographer about your event..." rows={3} style={{ ...inputStyle, resize: 'vertical' as const }} />
                  </div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <div style={{ flex: 1 }}>
                      <label style={{ display: 'block', color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Start Time *</label>
                      <input type="time" value={evtStartTime} onChange={e => setEvtStartTime(e.target.value)} style={inputStyle} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={{ display: 'block', color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, marginBottom: 6 }}>End Time</label>
                      <input type="time" value={evtEndTime} onChange={e => setEvtEndTime(e.target.value)} style={inputStyle} />
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Guest Count</label>
                    <input type="number" min={1} value={evtGuests} onChange={e => setEvtGuests(parseInt(e.target.value) || '')} placeholder="Expected number of guests" style={inputStyle} />
                  </div>
                  <div style={{ position: 'relative' }}>
                    <label style={{ display: 'block', color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Venue Name</label>
                    <input
                      type="text"
                      value={evtVenueName}
                      onFocus={() => setVenueLocFocused(true)}
                      onBlur={() => setTimeout(() => setVenueLocFocused(false), 200)}
                      onChange={e => setEvtVenueName(e.target.value)}
                      placeholder="Type to search venue (e.g. Kigali Convention Centre)"
                      style={inputStyle}
                    />
                    {venueLocFocused && evtVenueName.trim().length > 0 && venueLocSuggestions.length > 0 && (
                      <div style={{ marginTop: 6, borderRadius: 12, border: `1px solid ${INPUT_BORDER}`, background: '#ffffff', boxShadow: '0 12px 28px rgba(0,0,0,0.14)', overflow: 'hidden', zIndex: 30 }}>
                        {venueLocSuggestions.map((loc: LocationSuggestion, idx: number) => {
                          const isFirst = idx === 0;
                          return (
                            <button
                              key={loc.id}
                              type="button"
                              onMouseDown={e => e.preventDefault()}
                              onClick={() => {
                                setEvtVenueName(loc.fullText);
                                setVenueLocFocused(false);
                              }}
                              style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', border: 'none', borderBottom: `1px solid ${INPUT_BORDER}`, background: 'transparent', textAlign: 'left', cursor: 'pointer' }}
                            >
                              <i className={`bi ${isFirst ? 'bi-stars' : 'bi-geo-alt-fill'}`} style={{ color: isFirst ? ACCENT : '#F20C8F' }} />
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontSize: 13, fontWeight: 700, color: TEXT_PRIMARY }}>{loc.title}</div>
                                <div style={{ fontSize: 11.5, color: TEXT_MUTED }}>{loc.subtitle}</div>
                              </div>
                              <span style={{ padding: '2px 8px', borderRadius: 999, fontSize: 10.5, fontWeight: 800, background: isFirst ? 'rgba(8,58,133,0.10)' : 'rgba(242,12,143,0.10)', color: isFirst ? ACCENT : '#F20C8F' }}>
                                {isFirst ? 'Suggestion' : 'Google Maps'}
                              </span>
                            </button>
                          );
                        })}
                        {loadingVenueLocGoogle && (
                          <div style={{ padding: '6px 12px', fontSize: 11.5, color: TEXT_MUTED }}>Searching Google Maps...</div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Coordinator-specific fields */}
                  {isCoordinator && (
                    <>
                      <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: 14, marginTop: 4 }}>
                        <p style={{ color: ACCENT, fontSize: 12, fontWeight: 600, margin: '0 0 12px', textTransform: 'uppercase' as const, letterSpacing: 1 }}>
                          <i className="bi bi-person-badge" style={{ marginRight: 6 }}></i>Coordinator Fields
                        </p>
                      </div>
                      <div>
                        <label style={{ display: 'block', color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Organizer Name *</label>
                        <input type="text" value={evtOrganizer} onChange={e => setEvtOrganizer(e.target.value)} placeholder="Event organizer name" style={inputStyle} />
                      </div>
                      <div>
                        <label style={{ display: 'block', color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Tags</label>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <input type="text" value={evtTagInput} onChange={e => setEvtTagInput(e.target.value)} placeholder="Type a tag (e.g. wedding) then click Add" style={{ ...inputStyle, flex: 1 }}
                            onKeyDown={e => {
                              if (e.key === 'Enter' && evtTagInput.trim()) {
                                e.preventDefault();
                                if (!evtTags.includes(evtTagInput.trim())) {
                                  setEvtTags(prev => [...prev, evtTagInput.trim()]);
                                }
                                setEvtTagInput('');
                              }
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const v = evtTagInput.trim();
                              if (!v) return;
                              if (!evtTags.includes(v)) setEvtTags(prev => [...prev, v]);
                              setEvtTagInput('');
                            }}
                            disabled={!evtTagInput.trim()}
                            style={{
                              padding: '0 16px', borderRadius: 8, border: 'none',
                              background: evtTagInput.trim() ? ACCENT : '#cbd5e1',
                              color: '#ffffff', fontSize: 13, fontWeight: 600,
                              cursor: evtTagInput.trim() ? 'pointer' : 'not-allowed',
                            }}
                          >
                            Add
                          </button>
                        </div>
                        {evtTags.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                            {evtTags.map((tag, i) => (
                              <span key={i} style={{ padding: '4px 10px', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 12, fontSize: 12, color: ACCENT, display: 'flex', alignItems: 'center', gap: 4 }}>
                                #{tag}
                                <button onClick={() => setEvtTags(prev => prev.filter((_, j) => j !== i))} style={{ background: 'none', border: 'none', color: TEXT_MUTED, cursor: 'pointer', padding: 0, fontSize: 14, lineHeight: 1 }}>
                                  <i className="bi bi-x"></i>
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div>
                        <label style={{ display: 'block', color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Stream Fee (per viewer)</label>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <FlagCurrencySelect
                            value={evtStreamFeeCurrencyId}
                            onChange={setEvtStreamFeeCurrencyId}
                            placeholder="RWF"
                            options={currencies.map(c => ({ value: c.id, code: c.code || c.symbol || '', name: c.name }))}
                            style={{ ...inputStyle, flex: '0 0 110px', width: 110 }}
                          />
                          <input
                            type="number"
                            min={0}
                            value={evtStreamFee}
                            onChange={e => setEvtStreamFee(parseInt(e.target.value) || '')}
                            placeholder="Leave blank or 0 for free streaming"
                            style={{ ...inputStyle, flex: 1 }}
                          />
                        </div>
                        <p style={{ color: TEXT_MUTED, fontSize: 11, margin: '4px 0 0' }}>Charged to each anonymous viewer who joins the live stream.</p>
                      </div>
                      <div>
                        <label style={{ display: 'block', color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Group Stream Discount (%)</label>
                        <input type="number" min={0} max={50} value={evtGroupDiscount} onChange={e => setEvtGroupDiscount(parseInt(e.target.value) || '')} placeholder="0-50" style={inputStyle} />
                        <p style={{ color: TEXT_MUTED, fontSize: 11, margin: '4px 0 0' }}>Discount for group stream access (0-50%)</p>
                      </div>
                    </>
                  )}

                  <WishStyles />
                  <WishInvitesField light value={evtWishInvites} error={evtWishInvitesErr} disabled={state.isSubmitting} onChange={(v) => { setEvtWishInvites(v); setEvtWishInvitesErr(null); }} />

                  <button onClick={handleCompleteBooking} disabled={state.isSubmitting} style={{ ...btnPrimary, marginTop: 8, opacity: state.isSubmitting ? 0.6 : 1 }}>
                    {state.isSubmitting ? (
                      <><div style={{ width: 16, height: 16, border: '2px solid #d1d5db', borderTopColor: '#fff', borderRadius: '50%', animation: 'bwSpin 0.8s linear infinite' }} /> Creating Booking...</>
                    ) : (
                      <><i className="bi bi-check-circle-fill"></i> Complete Booking</>
                    )}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
          {activeGlobalError && (
            <div
              role="alert"
              style={{
                padding: '10px 18px',
                borderTop: `1px solid #FECACA`,
                background: '#FEF2F2',
                color: '#DC2626',
                fontSize: 13,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexShrink: 0,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <i className="bi bi-exclamation-octagon-fill" style={{ fontSize: 15, flexShrink: 0 }} />
                <span>{activeGlobalError}</span>
              </div>
              <button
                type="button"
                onClick={clearActiveGlobalError}
                aria-label="Dismiss error"
                style={{ background: 'transparent', border: 'none', color: '#DC2626', cursor: 'pointer', padding: 4, fontSize: 15, lineHeight: 1 }}
              >
                <i className="bi bi-x-lg" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Photographer Preview Overlay ── */}
      {state.showPhotographerPreview && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: OVERLAY_BG, backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{
            width: '100%', maxWidth: 540, maxHeight: '88vh', overflowY: 'auto',
            background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 20,
            padding: '24px', boxShadow: '0 24px 60px rgba(0,0,0,0.15)', position: 'relative',
          }}>
            <button onClick={() => dispatch({ type: 'SHOW_PREVIEW', id: null })} style={{
              position: 'absolute', top: 14, right: 14, zIndex: 10, width: 36, height: 36,
              borderRadius: '50%', background: '#f3f4f6', border: '1px solid #e5e7eb',
              color: '#6b7280', fontSize: 16, cursor: 'pointer', display: 'flex',
              alignItems: 'center', justifyContent: 'center',
            }}>
              <i className="bi bi-x-lg"></i>
            </button>

            {previewLoading ? (
              <div style={{ textAlign: 'center', padding: 60 }}>
                <div style={{ width: 36, height: 36, border: '3px solid #e5e7eb', borderTopColor: ACCENT, borderRadius: '50%', animation: 'bwSpin 0.8s linear infinite', margin: '0 auto' }} />
              </div>
            ) : previewPhotographer ? (
              <div>
                {/* Header */}
                <div style={{ display: 'flex', gap: 16, marginBottom: 20 }}>
                  <div style={{ width: 72, height: 72, borderRadius: '50%', background: '#e5e7eb', overflow: 'hidden', flexShrink: 0 }}>
                    {getProfileImg(previewPhotographer) && (
                      <img src={getProfileImg(previewPhotographer)!} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    )}
                  </div>
                  <div>
                    <h3 style={{ color: TEXT_PRIMARY, fontSize: 18, fontWeight: 700, margin: '0 0 4px' }}>
                      {displayName(previewPhotographer)}
                    </h3>
                    {previewPhotographer.city && <p style={{ color: TEXT_MUTED, fontSize: 13, margin: '0 0 4px' }}><i className="bi bi-geo-alt" style={{ marginRight: 4 }}></i>{previewPhotographer.city}</p>}
                    <div style={{ display: 'flex', gap: 12, fontSize: 13 }}>
                      <span style={{ color: '#FBBF24' }}><i className="bi bi-star-fill" style={{ marginRight: 4 }}></i>{previewPhotographer.rating?.toFixed(1) || '-'}</span>
                      <span style={{ color: TEXT_SECONDARY }}>{previewPhotographer.completedEvents || 0} events</span>
                    </div>
                  </div>
                </div>

                {/* About */}
                {previewPhotographer.about && (
                  <div style={{ marginBottom: 16 }}>
                    <h4 style={{ color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, margin: '0 0 6px' }}>About</h4>
                    <p style={{ color: TEXT_MUTED, fontSize: 13, lineHeight: 1.5, margin: 0 }}>{previewPhotographer.about}</p>
                  </div>
                )}

                {/* Specialties */}
                {previewPhotographer.specialties && previewPhotographer.specialties.length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <h4 style={{ color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, margin: '0 0 6px' }}>Specialties</h4>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {previewPhotographer.specialties.map((s, i) => {
                        const name = typeof s === 'string' ? s : (s as unknown as Record<string, unknown>).name as string || '';
                        return <span key={i} style={{ padding: '4px 10px', background: '#f3f4f6', borderRadius: 12, fontSize: 11, color: TEXT_SECONDARY }}>{name}</span>;
                      })}
                    </div>
                  </div>
                )}

                {/* Reviews */}
                {previewPhotographer.reviews && previewPhotographer.reviews.length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <h4 style={{ color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, margin: '0 0 8px' }}>Reviews</h4>
                    {previewPhotographer.reviews.slice(0, 3).map((r, i) => (
                      <div key={i} style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 10, padding: 12, marginBottom: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                          {'★'.repeat(Math.round(r.rating || 0)).split('').map((_, si) => (
                            <i key={si} className="bi bi-star-fill" style={{ color: '#FBBF24', fontSize: 10 }}></i>
                          ))}
                        </div>
                        <p style={{ color: TEXT_MUTED, fontSize: 12, margin: 0, lineHeight: 1.4 }}>
                          {(r as unknown as Record<string, unknown>).review as string || (r as unknown as Record<string, unknown>).comment as string || ''}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Booked dates note */}
                {previewBookedDates.length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <h4 style={{ color: TEXT_SECONDARY, fontSize: 13, fontWeight: 600, margin: '0 0 6px' }}>Availability</h4>
                    <p style={{ color: TEXT_MUTED, fontSize: 12, margin: 0 }}>
                      {previewBookedDates.length} date{previewBookedDates.length !== 1 ? 's' : ''} booked in the next 60 days
                    </p>
                  </div>
                )}

                {/* View full profile - booking is initiated from there */}
                <button onClick={() => {
                  dispatch({ type: 'SHOW_PREVIEW', id: null });
                  handleViewProfile(state.showPhotographerPreview!);
                }} style={{ ...btnPrimary, marginTop: 8 }}>
                  <i className="bi bi-person-vcard-fill"></i> View Full Profile
                </button>
              </div>
            ) : (
              <p style={{ color: TEXT_MUTED, textAlign: 'center', padding: 40 }}>Photographer not found.</p>
            )}
          </div>
        </div>
      )}

      {/* ── Payment Modal ── */}
      {showPaymentModal && paymentDeclarationId && (
        <XentriPayModal
          isOpen={showPaymentModal}
          onClose={handlePaymentClose}
          onSuccess={handlePaymentSuccess}
          onError={handlePaymentError}
          amount={paymentAmountValue}
          currencyCode={paymentCurrencyCode}
          currencyId={paymentCurrencyId}
          paymentType="booking"
          declarationId={paymentDeclarationId}
          eventId={paymentEventId || undefined}
          title="Complete Booking Payment"
          subtitle={`First milestone payment (${state.paymentMilestone?.option === 'full' ? '100%' : state.paymentMilestone?.option === 'half' ? '50%' : '70%'})`}
        />
      )}

      {/* ── Revoking overlay ── */}
      {isRevoking && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 10001, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: '#fff', borderRadius: 16, padding: '32px 24px', textAlign: 'center', maxWidth: 320 }}>
            <div style={{ width: 32, height: 32, border: '3px solid #e5e7eb', borderTopColor: ACCENT, borderRadius: '50%', animation: 'bwSpin 0.8s linear infinite', margin: '0 auto 16px' }} />
            <p style={{ color: TEXT_SECONDARY, fontSize: 14, margin: 0 }}>Cancelling booking...</p>
          </div>
        </div>
      )}

      <style jsx global>{`
        @keyframes bwSpin { to { transform: rotate(360deg); } }
      `}</style>
    </>
  );
};

export default BookingWizard;
