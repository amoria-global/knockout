'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { pollXentriPayStatus } from '@/lib/APIs/payments/xentripay';
import { isUnknownStartOutcome } from '@/lib/APIs/payments/startOutcome';
import type { PhoneValue } from '../components/phone/InternationalPhoneInput';
import PayWindow, { type PayFace } from '../components/payments/PayWindow';
import { usePayCopy } from '../components/payments/payCopy';
import { useTheme, useThemedPage } from '@/lib/theme/theme';

/**
 * Sessionless payment receiver. The mobile app hands a buyer off here with a
 * one-time token when a payment has to finish in a browser:
 *
 *   /user/complete-payment?ref={token}
 *
 * Query params:
 *   ref - handoff token (UUID) minted by the backend for one pending payment
 *
 * Flow (everything below is PUBLIC — no login, no Authorization header):
 *   1. GET  /api/remote/public/payments/handoff/{ref}
 *        -> { action:1, data:{ type, amount, currency, currencySymbol,
 *             eventTitle, expiresAt, declarationStatus? } }
 *        404 = link invalid, 410 = link expired.
 *   2. Buyer picks MTN / Airtel (phone required) or card, then
 *      POST /api/remote/public/payments/handoff/{ref}/initiate
 *        -> { action:1, data:{ refid, tid, paymentUrl } }
 *      Card returns a paymentUrl we open in a new tab.
 *   3. Poll the existing public status endpoint
 *      GET /api/remote/public/payments/xentripay/status/{refid}
 *      (via pollXentriPayStatus with usePublic=true) until SUCCESS/FAILED.
 *   4. Success -> confirmation, buyer returns to the app. Failure -> the
 *      window says so and leads back to the form; the token allows it.
 */

const BACKEND_BASE = (process.env.NEXT_PUBLIC_API_URL
    || 'https://backend.connekyt.com').replace(/\/$/, '');

// 'unconfirmed': a timeout or status error after initiation. The charge may
// have landed, so this step never shows the Pay button (docs/PAYMENTS.md
// rule 2). Only an explicit gateway FAILED or a backend refusal returns the
// buyer to the form.
type Step = 'loading' | 'invalid' | 'expired' | 'error' | 'form' | 'initiating' | 'pending' | 'unconfirmed' | 'declined' | 'success';

interface HandoffData {
  type: string; // 'BOOKING_DECLARATION' | 'ARCHIVE'
  amount: number;
  currency: string;
  currencySymbol: string;
  eventTitle?: string;
  expiresAt?: string;
  declarationStatus?: string;
}

/** The same window as every other payment; here it is the whole page, because the app opened it for this alone. */
const FACES: Record<Step, PayFace> = { loading: 'checking', invalid: 'stopped', expired: 'stopped', error: 'stopped', form: 'method', initiating: 'method', pending: 'processing', declined: 'declined', unconfirmed: 'unknown', success: 'success' };

interface MethodTile {
  id: 'mtn' | 'airtel' | 'card';
  name: string;
  image: string;
  provider: string; // value sent to the backend ("MTN", "AIRTEL", "CARD")
}

const PAYMENT_METHODS: MethodTile[] = [
  { id: 'mtn', name: 'MTN Mobile Money', image: '/pay/momo.webp', provider: 'MTN' },
  { id: 'airtel', name: 'Airtel Money', image: '/pay/airtel.svg', provider: 'AIRTEL' },
  { id: 'card', name: 'VISA & Master Card', image: '/cards.png', provider: 'CARD' },
];

function CompletePaymentContent(): React.JSX.Element {
  const searchParams = useSearchParams(), l = usePayCopy().link, night = useTheme() === 'dark';
  useThemedPage();
  const ref = searchParams.get('ref') || '';

  const [step, setStep] = useState<Step>('loading');
  const [handoff, setHandoff] = useState<HandoffData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedMethod, setSelectedMethod] = useState<MethodTile['id'] | null>(null);
  const [phoneVal, setPhoneVal] = useState<PhoneValue | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);

  const stopPollingRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!ref) {
      setStep('invalid');
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${BACKEND_BASE}/api/remote/public/payments/handoff/${ref}`);
        if (cancelled) return;
        if (res.status === 404) { setStep('invalid'); return; }
        if (res.status === 410) { setStep('expired'); return; }
        const j = await res.json().catch(() => ({}));
        if (!res.ok || j?.action !== 1 || !j?.data) {
          setLoadError(j?.message || null);
          setStep('error');
          return;
        }
        setHandoff(j.data as HandoffData);
        setStep('form');
      } catch {
        if (cancelled) return;
        setLoadError(null); // the window says it itself
        setStep('error');
      }
    })();
    return () => { cancelled = true; };
  }, [ref]);

  // Stop any in-flight status polling when the page unmounts
  useEffect(() => () => { stopPollingRef.current?.(); }, []);

  const isCard = selectedMethod === 'card';
  const canPay = !!selectedMethod && (isCard || !!phoneVal?.isValid);

  const startPolling = (refid: string, card: boolean) => {
    stopPollingRef.current?.();
    stopPollingRef.current = pollXentriPayStatus(
      refid,
      {
        onSuccess: () => setStep('success'),
        // Explicit gateway FAILED past the card grace window: nothing was
        // charged, so the form (and its Pay button) is safe.
        onFailure: () => {
          setPayError(null);
          setStep('declined');
        },
        // Timeout or status error: the charge may have landed.
        onError: () => setStep('unconfirmed'),
      },
      2000,
      150,
      true, // public status endpoint — this page has no session
      // Card sessions report FAILED before the buyer even types their card
      // number - keep polling through those early FAILEDs (see
      // pollXentriPayStatus docs / XentriPayModal which uses the same value).
      card ? 180_000 : 0
    );
  };

  const startPay = async () => {
    if (!canPay || !handoff) return;
    const method = PAYMENT_METHODS.find((m) => m.id === selectedMethod);
    if (!method) return;

    // Open the card tab synchronously (inside the click handler) - mobile
    // browsers block window.open() after an await because the user-gesture
    // chain is broken. Navigate it to the gateway URL once initiate responds.
    const cardWindow: Window | null = isCard ? window.open('about:blank', '_blank') : null;

    setPayError(null);
    setStep('initiating');
    // True once the backend has answered. A refusal it sends back is definite
    // (nothing charged); no answer at all means the POST may have reached the
    // gateway, so the outcome is unknown (docs/PAYMENTS.md rule 3).
    let answered = false;
    try {
      const res = await fetch(`${BACKEND_BASE}/api/remote/public/payments/handoff/${ref}/initiate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(isCard ? {} : { phone: phoneVal?.digits ?? '', telecomProvider: method.provider }),
          paymentMethod: isCard ? 'CARD' : 'MOBILE_MONEY',
        }),
      });
      answered = true;
      if (res.status === 404) { cardWindow?.close(); setStep('invalid'); return; }
      if (res.status === 410) { cardWindow?.close(); setStep('expired'); return; }
      const j = await res.json().catch(() => ({}));
      // An answer can also say that nobody knows (a gateway timeout, a payment already under way): never the Pay button then.
      if (isUnknownStartOutcome({ success: res.ok && j?.action === 1, statusCode: res.status, data: j?.data ?? j, error: j?.message })) { setStep('unconfirmed'); return; }
      if (!res.ok || j?.action !== 1 || !j?.data?.refid) {
        throw new Error(j?.message || `HTTP ${res.status}`);
      }
      const url: string | undefined = j.data.paymentUrl;
      if (url) {
        setPaymentUrl(url);
        if (cardWindow) {
          cardWindow.location.href = url;
        } else {
          window.open(url, '_blank');
        }
      } else {
        cardWindow?.close();
      }
      setStep('pending');
      startPolling(j.data.refid, isCard);
    } catch (e) {
      if (!answered) {
        // Leave the card tab open: if the session was created, the buyer
        // may be paying in it right now.
        setStep('unconfirmed');
        return;
      }
      cardWindow?.close();
      setPayError(e instanceof Error ? e.message : 'Could not initiate payment');
      setStep('form');
    }
  };

  const money = handoff ? (handoff.currency === 'USD' ? `$${handoff.amount.toLocaleString('en-US', { maximumFractionDigits: 2 })}` : `${handoff.currency} ${handoff.amount.toLocaleString('en-US', { maximumFractionDigits: handoff.currency === 'RWF' ? 0 : 2 })}`) : '';
  const kind = handoff?.type === 'BOOKING_DECLARATION' ? l.booking : handoff?.type === 'ARCHIVE' ? l.archive : l.other;
  const say = { loading: { title: '', line: l.loading }, invalid: { title: l.gone, line: l.goneLine }, expired: { title: l.late, line: l.lateLine }, error: { title: l.lost, line: l.lostLine }, success: { title: l.paid, line: l.paidLine(money) } }[step as string];

  return (
    <PayWindow
      alone face={FACES[step]} night={night} title={kind} subtitle={handoff?.eventTitle} money={money} parts={[]} listedNote={null} currency={handoff?.currency ?? 'RWF'} held={handoff?.type === 'BOOKING_DECLARATION'}
      country="RW" momoMissing={false} methods={PAYMENT_METHODS} method={selectedMethod} onMethod={(id) => { setSelectedMethod(id as MethodTile['id']); setPayError(null); }} onPhone={setPhoneVal} phoneEnd={phoneVal?.digits?.slice(-3) ?? ''}
      geo={{ blocked: false, cardOnly: false }} error={step === 'error' ? loadError : payError} ready={canPay} loading={step === 'initiating'} asksMore={false} onPay={startPay} onRetry={() => { setPayError(null); setStep('form'); }} onClose={() => {}} refid={null} cardUrl={paymentUrl}
      say={say} steps={l.steps} meanwhile={step === 'error' ? { label: l.reload, go: () => window.location.reload() } : undefined}
    />
  );
}

export default function CompletePaymentPage(): React.JSX.Element {
  return (
    <Suspense fallback={null}>
      <CompletePaymentContent />
    </Suspense>
  );
}
