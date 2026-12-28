'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { API_ENDPOINTS } from '@/lib/api/config';
import { resolveDonationRate } from '@/lib/payments/displayRates';
import { usePayCopy } from './payments/payCopy';
import './sizes.css';
import '../styles/base.css';
import './payments/pay.css';

/**
 * The question about a donation, after Pay and before the payment starts. It must never look like a part of the price: it says first that
 * it is only if the person wants to, nothing is chosen beforehand, the sum with and without it is always written, and closing it, Escape
 * and "Not now" all go on to the payment without a donation. The amounts come from the backend and are converted only with a real rate.
 */

export interface DonationPromptModalProps {
  isOpen: boolean;
  /** User chose NOT to donate - proceed to payment unchanged. */
  onSkip: () => void;
  /** User added a donation of this amount in `currencyCode`. */
  onDonate: (amount: number) => void;
  /** Currency code (e.g. "RWF", "USD") used for display formatting. */
  currencyCode: string;
  /** Payment amount the donation would be added on top of (display only). */
  paymentAmount: number;
  /** Optional cause name override. */
  cause?: string;
  /** Optional impact paragraph override. */
  impact?: string;
  /** The window under it is dark. */
  dark?: boolean;
}

const FALLBACK_TIERS = [500, 1000, 2000, 5000];

const DonationPromptModal: React.FC<DonationPromptModalProps> = ({
  isOpen,
  onSkip,
  onDonate,
  currencyCode,
  paymentAmount,
  cause,
  impact,
  dark = false,
}) => {
  const c = usePayCopy(), box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (isOpen) box.current?.focus({ preventScroll: true }); }, [isOpen]);
  const [tiers, setTiers] = useState<number[]>(FALLBACK_TIERS);
  const [selectedTier, setSelectedTier] = useState<number | null>(null);
  const [customAmount, setCustomAmount] = useState('');
  const [isCustom, setIsCustom] = useState(false);
  // The fallback tiers are RWF. A tier is only offered in another currency when the
  // backend supplied the rate to convert it; without one it is hidden rather than
  // relabelled (a preset 500 RWF must never become a 500 USD donation).
  const [baseCurrency, setBaseCurrency] = useState<string>('RWF');
  const [apiRate, setApiRate] = useState<number | null>(null);
  const resolvedRate = resolveDonationRate(currencyCode, baseCurrency, apiRate);
  const exchangeRate = resolvedRate ?? 1;

  // Fetch tiers + exchange rate from public donation API
  const fetchTiers = useCallback(async () => {
    try {
      const baseUrl = (process.env.NEXT_PUBLIC_API_URL || 'https://backend.connekyt.com').replace(/\/$/, '');
      const res = await fetch(`${baseUrl}${API_ENDPOINTS.PUBLIC.DONATION_TIERS}`);
      if (res.ok) {
        const json = await res.json();
        const data = json.data;
        if (data?.tiers?.length) {
          setTiers(data.tiers.map((t: { amount: number }) => t.amount));
        }
        if (typeof data?.baseCurrency === 'string' && data.baseCurrency) setBaseCurrency(data.baseCurrency);
        if (data?.exchangeRates && currencyCode && currencyCode !== data.baseCurrency) {
          const base = data.exchangeRates[data.baseCurrency];
          const target = data.exchangeRates[currencyCode];
          if (base?.rateToUsd && target?.rateToUsd) {
            setApiRate(target.rateToUsd / base.rateToUsd);
          }
        }
      }
    } catch {
      // Silent - fallback tiers remain
    }
  }, [currencyCode]);

  // Reset state and fetch tiers each time the modal opens
  useEffect(() => {
    if (isOpen) {
      setSelectedTier(null);
      setCustomAmount('');
      setIsCustom(false);
      setApiRate(null);
      fetchTiers();
    }
  }, [isOpen, fetchTiers]);

  // ESC closes - equivalent to skip
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSkip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onSkip]);

  if (!isOpen) return null;

  const convert = (rwfAmount: number): number => {
    if (exchangeRate === 1) return Math.round(rwfAmount);
    return Math.round(rwfAmount * exchangeRate * 100) / 100;
  };

  const fmt = (val: number): string => {
    const formatted = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: exchangeRate === 1 ? 0 : 2,
    }).format(val);
    return `${currencyCode} ${formatted}`;
  };

  const getDonationAmount = (): number => {
    if (isCustom && customAmount) return parseFloat(customAmount) || 0;
    if (selectedTier !== null) return convert(selectedTier);
    return 0;
  };

  const donationAmount = getDonationAmount();
  const hasDonation = donationAmount > 0;

  const handleAdd = () => {
    if (donationAmount > 0) onDonate(donationAmount);
  };

  // Must stand inside .ln for its colours, but the prompt also opens on pages that do not have the shared look, so it brings the class itself.
  return (
    <div className="ln pay-more" data-over="" data-night={dark || undefined} data-no-translate="" onMouseDown={(e) => { if (e.target === e.currentTarget) onSkip(); }}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="dp-title" tabIndex={-1} onMouseDown={(e) => e.stopPropagation()}>
        <p className="pay-tag">{c.optional}</p>
        <h2 id="dp-title">{cause ?? c.love}</h2>
        <p>{impact ?? c.loveLine} {c.stays(fmt(paymentAmount))}</p>
        <div className="pay-gifts">
          {(resolvedRate === null ? [] : tiers).map((tier) => {
            const on = !isCustom && selectedTier === tier;
            return <button key={tier} type="button" aria-pressed={on} onClick={() => { setSelectedTier(on ? null : tier); setIsCustom(false); setCustomAmount(''); }}>{fmt(convert(tier))}</button>;
          })}
          <button type="button" aria-pressed={isCustom} onClick={() => { setIsCustom(!isCustom); setSelectedTier(null); setCustomAmount(''); }}>{c.ownAmount}</button>
        </div>
        {isCustom && <input type="number" inputMode="decimal" min="0" autoFocus value={customAmount} onChange={(e) => setCustomAmount(e.target.value)} placeholder={c.amountIn(currencyCode)} aria-label={c.amountIn(currencyCode)} />}
        <p className="pay-with"><span>{hasDonation ? c.withIt : c.toPay}</span><b>{fmt(paymentAmount + donationAmount)}</b></p>
        <div className="pay-acts"><button type="button" className="ln-btn ln-btn-line" onClick={onSkip}>{c.without}</button><button type="button" className="ln-btn ln-btn-pink" disabled={!hasDonation} onClick={handleAdd}>{hasDonation ? c.give(fmt(donationAmount)) : c.donation}</button></div>
        <button type="button" className="pay-x" onClick={onSkip} aria-label={c.without}><svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="m2 2 12 12M14 2 2 14" /></svg></button>
      </div>
    </div>
  );
};

export default DonationPromptModal;
