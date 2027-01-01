import { useEffect, useMemo, useState } from 'react';
import { getCurrencies, getCurrencyRates, getDonationTiers, type Currency } from '@/lib/APIs/public';

/** How far a gift weaves the basket, from its worth in Rwandan francs. Every gift gives a real piece of it, and a big one fills it. */
export const woven = (rwf: number) => (rwf > 0 ? Math.min(1, Math.max(.12, .14 + (.86 * Math.log10(rwf / 300)) / Math.log10(50000 / 300))) : 0);
export const ROUNDS = 19;
/** As every payment window writes it: the currency first. */
export const say = (n: number, c: string) => (c === 'USD' ? '$' : `${c} `) + n.toLocaleString('en-US', { maximumFractionDigits: 2 });
/** One US dollar in each currency, as the server writes its rates. */
const KNOWN: Record<string, number> = { RWF: 1300, USD: 1 };
/** A round number near this one, so that nobody is offered a gift of 1.37. */
export const round = (n: number) => { if (!(n > 0)) return 0; if (n < 1.25) return 1; const m = 10 ** Math.floor(Math.log10(n)); return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8, 10].reduce((a, b) => (Math.abs(b * m - n) < Math.abs(a * m - n) ? b : a)) * m; };

/** The amounts to choose from, the currencies, and the rate between them, from the server, with two that always work. */
export function useMoney() {
  const [tiers, setTiers] = useState([1000, 2000, 5000, 10000]), [base, setBase] = useState('RWF'), [rates, setRates] = useState<Record<string, number>>(KNOWN), [list, setList] = useState<Currency[]>([]);
  useEffect(() => {
    getDonationTiers().then((r) => { if (!r.success || !r.data) return; if (r.data.tiers?.length) setTiers(r.data.tiers.map((t) => t.amount)); if (r.data.baseCurrency) setBase(r.data.baseCurrency); }).catch(() => {});
    getCurrencyRates().then((r) => { if (!r.success || !r.data) return; const got = Object.entries(r.data).filter(([, x]) => x.rateToUsd).map(([k, x]) => [k, x.rateToUsd as number]); if (got.length) setRates(Object.fromEntries(got)); }).catch(() => {});
    getCurrencies().then((r) => { if (r.success && Array.isArray(r.data) && r.data.length) setList(r.data); }).catch(() => {});
  }, []);
  return useMemo(() => {
    const known = rates[base] != null, rate = (from: string, to: string) => (from === to ? 1 : rates[from] && rates[to] ? rates[to] / rates[from] : 0);
    const codes = known ? [...new Set([base, ...Object.keys(rates)])].filter((c) => !list.length || c === base || list.some((x) => x.code === c)) : [base];
    return { base, codes, tiers, /** The amounts of the list, in another currency. */ into: (to: string) => (to === base ? tiers : [...new Set(tiers.map((n) => round(n * rate(base, to))))].filter((n) => n > 0)), francs: (n: number, from: string) => n * rate(from, 'RWF'), id: (code: string) => list.find((x) => x.code === code)?.id ?? '' };
  }, [tiers, base, rates, list]);
}
