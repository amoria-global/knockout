import type { PublicEvent } from '@/lib/APIs/public';
import { eventStartMs, getEventStatus, instantOf, type EventStatus } from '@/lib/events/eventStatus';
import type { EffectivePrice } from '@/lib/geoPricing';

/** What an event says about itself, read once for the list, the event's own page and the pass. Nothing here knows about the screen. */
export type State = EventStatus | 'CANCELLED';
export const stateOf = (e: PublicEvent, now = Date.now()): State => {
  const s = (e.eventStatus || '').toUpperCase();
  if (s === 'CANCELLED' || s === 'CANCELED') return 'CANCELLED';
  const is = getEventStatus(e, now);
  // A free event has no stream of its own and is on all the same once the server calls it ongoing.
  return is !== 'ENDED' && s === 'ONGOING' ? 'LIVE' : is;
};

/** "Kigali Universe, CHIC Building (...) 3rd Floor KN 2 Ave, Kigali, Rwanda" is "Kigali Universe, Kigali" on a poster. */
export function placeOf(full?: string | null): string {
  const parts = (full ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  if (parts.length < 2) return parts[0] ?? '';
  const last = parts[parts.length - 1], town = parts.length > 2 ? parts[parts.length - 2] : last;
  return /\d/.test(town) || parts[0] === town ? [parts[0], last].join(', ') : `${parts[0]}, ${town}`;
}
export const kindOf = (e: PublicEvent) => e.eventCategory?.name?.trim() || '';

const DAY = /^(\d{4})-(\d{2})-(\d{2})/;
const civil = (day?: string | null) => { const m = (day ?? '').match(DAY); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12)) : null; };
/** A calendar day in the reader's language, never moved by a time zone. */
export function dayIn(day: string | null | undefined, locale: string, o: Intl.DateTimeFormatOptions): string {
  const d = civil(day);
  if (!d) return '';
  const s = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, { ...o, timeZone: 'UTC' }).format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}
/** "7:00 PM" in English, "19:00" elsewhere; '' when the event has no time. */
export function clockIn(time: string | null | undefined, locale: string): string {
  const m = (time ?? '').match(/^(\d{1,2}):(\d{2})/);
  return m ? new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : locale, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, 0, 1, +m[1], +m[2]))) : '';
}
/** The start on the reader's own clock, when that differs from the clock of the event. Many guests watch from abroad. */
export function hereClock(e: PublicEvent, locale: string): string {
  const at = e.startTime ? eventStartMs(e) : null;
  if (at == null) return '';
  const f = (tz?: string) => new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : locale, { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: tz }).format(at);
  const mine = f();
  return mine === f((e as { timezone?: string }).timezone || 'Africa/Kigali') ? '' : mine;
}

export interface Price { /** 'free', 'paid', or 'closed' where the visitor's country is kept out. */ is: 'free' | 'paid' | 'closed'; text: string }
/** The visitor's own price where the server knows it, else the price of the event. A place set to free is free. */
export function priceOf(e: PublicEvent, geo?: EffectivePrice | null): Price {
  if (geo?.block) return { is: 'closed', text: geo.block.message };
  const code = geo?.currencyAbbreviation || e.streamFeeCurrencyAbbreviation || 'RWF';
  const n = geo?.price != null ? geo.price : e.streamFee || e.price || 0;
  return n > 0 ? { is: 'paid', text: `${code} ${n.toLocaleString('en-US')}` } : { is: 'free', text: '' };
}

export type When = 'all' | 'today' | 'tomorrow' | 'this-week' | 'this-month' | 'next-month';
export const WHENS: When[] = ['all', 'today', 'tomorrow', 'this-week', 'this-month', 'next-month'];
/** Whether a day falls in a stretch of time, counted on the calendar of Kigali. A week ends on Sunday. */
export function inWhen(day: string | null | undefined, when: When, now = Date.now()): boolean {
  if (when === 'all') return true;
  const d = (day ?? '').slice(0, 10);
  if (!DAY.test(d)) return false;
  const t = new Date(now + 2 * 3600e3), at = (n: number) => new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() + n)).toISOString().slice(0, 10), today = at(0);
  if (when === 'today') return d === today;
  if (when === 'tomorrow') return d === at(1);
  if (when === 'this-week') return d >= today && d <= at((7 - t.getUTCDay()) % 7);
  const month = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + (when === 'next-month' ? 1 : 0), 1)).toISOString().slice(0, 7);
  return d.slice(0, 7) === month;
}

export interface Wish { text: string; kind: string; place: string; when: When }
export const ALL: Wish = { text: '', kind: '', place: '', when: 'all' };
const flat = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export function fits(e: PublicEvent, w: Wish, now = Date.now()): boolean {
  if (w.kind && flat(kindOf(e)) !== flat(w.kind)) return false;
  if (w.place && !flat(e.location ?? '').includes(flat(w.place))) return false;
  if (!inWhen(e.eventDate, w.when, now)) return false;
  const hay = flat([e.title, e.location, e.eventOrganizer, e.eventTags, kindOf(e), e.creator?.firstName, e.creator?.lastName].filter(Boolean).join(' '));
  return flat(w.text).split(/\s+/).every((x) => hay.includes(x));
}
/** What is on now, then what comes next, then what has been, the latest first. */
export function inOrder(all: PublicEvent[], now = Date.now()): PublicEvent[] {
  const rank = (e: PublicEvent) => ['LIVE', 'UPCOMING', 'ENDED', 'CANCELLED'].indexOf(stateOf(e, now)), at = (e: PublicEvent) => eventStartMs(e) ?? instantOf('2999-01-01', null)!;
  return [...all].sort((a, b) => rank(a) - rank(b) || (rank(a) < 2 ? at(a) - at(b) : at(b) - at(a)));
}

/** A free event asks for a code only when its host has one that works. The server says so; when it says nothing, we ask, as before. */
export const needsCode = (e: { hasInviteCode?: boolean | null }) => e.hasInviteCode !== false;

/** How long until the start, in the parts a clock shows. */
export function until(ms: number) { const s = Math.max(0, Math.floor(ms / 1000)); return { d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 }; }
export const hrefOf = (e: { id: string }) => `/user/events/view-event?id=${e.id}`;
export const photosOf = (e: { id: string; title?: string }) => `/user/find-my-photos?eventId=${encodeURIComponent(e.id)}&eventTitle=${encodeURIComponent(e.title || '')}`;
