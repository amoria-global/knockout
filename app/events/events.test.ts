import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import type { PublicEvent } from '@/lib/APIs/public';
import { EVENTS } from './copy';
import { curtainFor } from './Curtain';
import { wayOf } from './Door';
import { EVENT } from './eventCopy';
import { ALL, clockIn, dayIn, fits, inOrder, inWhen, needsCode, placeOf, priceOf, stateOf, until } from './facts';
import { PASS } from './passCopy';
import { heatOf, seatsFor } from './RoomLife';
import { ROOM } from './roomCopy';

const now = Date.UTC(2026, 11, 29, 10), ev = (o: Partial<PublicEvent>) => ({ id: 'x', title: 'X', eventStatus: 'PUBLISHED', eventDate: '2027-02-20', ...o }) as PublicEvent;

describe('what an event says about itself', () => {
  it('has one state, whoever asks', () => {
    expect(stateOf(ev({}), now)).toBe('UPCOMING');
    expect(stateOf(ev({ eventStatus: 'ONGOING', hasLiveStream: true }), now)).toBe('LIVE');
    expect(stateOf(ev({ eventStatus: 'ONGOING', eventDate: '2026-12-29' }), now)).toBe('LIVE'); // free, without a stream of its own
    expect(stateOf(ev({ eventStatus: 'ONGOING', streamStatus: 'ended' }), now)).toBe('ENDED');
    expect(stateOf(ev({ eventStatus: 'AWAITING_REVIEW' }), now)).toBe('ENDED');
    expect(stateOf(ev({ eventStatus: 'CANCELLED' }), now)).toBe('CANCELLED');
  });
  it('says a long address shortly', () => {
    expect(placeOf('Kigali Universe, CHIC Building (Corner House) 3rd Floor KN 2 Ave, Kigali, Rwanda')).toBe('Kigali Universe, Kigali');
    expect(placeOf('Bk Arena, KG 25 Ave, Rwanda')).toBe('Bk Arena, Rwanda');
    expect([placeOf('Kigali'), placeOf(''), placeOf(null)]).toEqual(['Kigali', '', '']);
  });
  it('never moves a day by a time zone, and writes it in the language of the reader', () => {
    expect(dayIn('2027-02-20', 'en', { weekday: 'long', day: 'numeric', month: 'long' })).toBe('Saturday 20 February');
    expect(dayIn('2027-02-20', 'fr', { weekday: 'long' })).toBe('Samedi');
    expect([dayIn(undefined, 'en', {}), clockIn(undefined, 'en')]).toEqual(['', '']);
    expect(clockIn('19:00:00', 'fr')).toBe('19:00');
  });
  it('shows the price of the visitor’s own place: a place set to free is free, a closed one has no price', () => {
    const e = ev({ streamFee: 10000, streamFeeCurrencyAbbreviation: 'RWF' });
    expect(priceOf(e)).toEqual({ is: 'paid', text: 'RWF 10,000' });
    expect(priceOf(e, { eventId: 'x', price: 0 }).is).toBe('free');
    expect(priceOf(e, { eventId: 'x', price: 7, currencyAbbreviation: 'USD' }).text).toBe('USD 7');
    expect(priceOf(e, { eventId: 'x', price: null, block: { unknown: false, message: 'no' } })).toEqual({ is: 'closed', text: 'no' });
  });
  it('asks for a code only when the host has one, and keeps asking when the server does not say', () => {
    expect([needsCode({ hasInviteCode: false }), needsCode({ hasInviteCode: true }), needsCode({ hasInviteCode: null }), needsCode({})]).toEqual([false, true, true, true]);
  });
  it('finds without accents and capitals, and by several words in any order', () => {
    const e = ev({ title: 'Fête De Noël', location: 'Musanze, Rwanda', eventCategory: { id: '1', name: 'Concert' } as never });
    expect(fits(e, { ...ALL, text: 'noel musanze' }, now)).toBe(true);
    expect(fits(e, { ...ALL, kind: 'concert', place: 'musanze' }, now)).toBe(true);
    expect(fits(e, { ...ALL, text: 'huye' }, now)).toBe(false);
  });
  it('counts days on the calendar of Kigali', () => {
    const late = Date.UTC(2026, 11, 31, 22, 30); // half past midnight on New Year's Day in Kigali
    expect(inWhen('2027-01-01', 'today', late)).toBe(true);
    expect(inWhen('2027-01-02', 'tomorrow', late)).toBe(true);
    expect(inWhen('2027-02-10', 'next-month', late)).toBe(true);
    expect(inWhen('2027-01-03', 'this-week', now)).toBe(true);
    expect(inWhen(undefined, 'today', now)).toBe(false);
  });
  it('puts live first, then the nearest, then the latest of the past', () => {
    const l = [ev({ id: 'old', eventStatus: 'COMPLETED', eventDate: '2026-05-01' }), ev({ id: 'far', eventDate: '2027-06-01' }), ev({ id: 'new', eventStatus: 'COMPLETED', eventDate: '2026-12-01' }), ev({ id: 'near', eventDate: '2027-01-02' }), ev({ id: 'on', eventStatus: 'ONGOING', hasLiveStream: true })];
    expect(inOrder(l, now).map((e) => e.id)).toEqual(['on', 'near', 'far', 'new', 'old']);
    expect(until(90061000)).toEqual({ d: 1, h: 1, m: 1, s: 1 });
  });
});

describe('the curtain before the player', () => {
  const e = { id: 'x', eventStatus: 'ONGOING', whepUrl: 'https://a' }, s = { granted: true, checking: false, paidEvent: true, codeEvent: false, deviceError: null, overlay: 'live' };
  it('is gone when there is a picture, and says why when there is none', () => {
    expect(curtainFor(e, s)).toBeNull();
    expect(curtainFor({ ...e, whepUrl: undefined }, s)).toBe('starting');
    expect(curtainFor({ ...e, eventStatus: 'PUBLISHED', eventDate: '2999-01-01', eventStartTime: '10:00', whepUrl: undefined }, s)).toBe('soon');
    expect(curtainFor(e, { ...s, overlay: 'paused' })).toBe('paused');
    expect(curtainFor({ ...e, eventStatus: 'PUBLISHED', eventDate: '2026-01-01', eventStartTime: '10:00', endTime: '11:00' }, { ...s, overlay: 'paused' })).toBe('paused'); // longer than planned
    expect(curtainFor(e, { ...s, overlay: 'ended' })).toBe('ended');
    expect(curtainFor({ ...e, eventStatus: 'CANCELLED' }, s)).toBe('off');
  });
  it('stays a break however long it lasts', () => {
    expect(readFileSync('app/pages/events/live-stream.tsx', 'utf8')).toMatch(/newStatus === 'PUBLISHED'\) \{[^}]*o === 'paused' \? o : 'scheduled'/);
  });
  it('lets nobody see "starting" who is not in, and never sells to somebody who has paid', () => {
    const out = { ...s, granted: false };
    expect(curtainFor(e, out)).toBe('pass');
    expect(curtainFor(e, { ...out, checking: true })).toBe('checking');
    expect(curtainFor({ ...e, hasPurchasedAccess: true }, out)).toBe('waiting');
    expect(curtainFor(e, { ...out, paidEvent: false, codeEvent: true })).toBe('code');
    expect(curtainFor(e, { ...s, deviceError: 'Reconnecting…' })).toBe('line');
    expect(curtainFor(e, { ...s, deviceError: 'Already watching' })).toBe('taken');
  });
});

describe('the front row', () => {
  const say = (sender: string, t: number) => ({ id: `${sender}${t}`, sender, text: 'hi', createdAt: new Date(1e12 + t * 1000).toISOString() });
  it('seats you in the middle and the latest speakers beside you, each once, and makes nobody up', () => {
    const row = seatsFor([say('Kevin', 5), say('Divine', 1), say('Kevin', 2), say('Grace', 9), say('Sonia', 3), say('A viewer', 10), say('Unknown', 11)], 'Sonia', 7);
    expect(row.map((s) => s?.name ?? null)).toEqual([null, 'Divine', 'Grace', 'Sonia', 'Kevin', null, null]);
    expect(row[3]).toMatchObject({ me: true });
    expect(seatsFor([], 'You', 5).filter(Boolean)).toHaveLength(1);
    expect(seatsFor(Array.from({ length: 40 }, (_, i) => say(`P${i}`, i)), 'Me', 9)).toHaveLength(9);
  });
  it('is warm only while people really react', () => {
    const now = 1e6, many = (n: number, ago = 1000) => Array(n).fill(now - ago);
    expect([heatOf([], now), heatOf(many(4), now), heatOf(many(10), now), heatOf(many(18), now), heatOf(many(50, 9000), now)]).toEqual([0, 1, 2, 3, 0]);
  });
});

describe('the door', () => {
  it('follows our own links only', () => {
    expect(wayOf('https://connekyt.com/user/events/ben-raya')).toBe('/user/events/ben-raya');
    expect(wayOf('connekyt.com/fr/user/events/x?tab=wishes')).toBe('/fr/user/events/x?tab=wishes');
    expect(wayOf('1190b2a8-998d-4ec3-b2c8-f283e9075d5f')).toBe('/user/events/view-event?id=1190b2a8-998d-4ec3-b2c8-f283e9075d5f');
    for (const x of ['https://evil.com/user/events/x', 'https://notconnekyt.com/user/events/x', 'https://connekyt.com/user/auth/login', 'jubilee', 'javascript:alert(1)']) expect(wayOf(x), x).toBeNull();
  });
});

describe('money and words', () => {
  it('never makes up a group code: it comes from the server or is asked for again', () => {
    const src = readFileSync('app/events/usePass.ts', 'utf8');
    expect(src).not.toMatch(/slice\(-8\)|toUpperCase\(\)/);
    expect(src).toMatch(/if \(!r\?\.success \|\| !d\?\.inviteCode\) return false/);
  });
  it('pays for a group as a viewer, signed in or not, so that every seat is counted', () => {
    const src = readFileSync('app/events/usePass.ts', 'utf8');
    expect(src).toMatch(/if \(!guest && people < 2\) \{ setGift\(0\); setPaying\(true\); return; \}/);
    expect(src).toMatch(/viewer: guest \|\| people > 1 \? viewer : ''/);
    expect(readFileSync('app/events/Pass.tsx', 'utf8')).toMatch(/viewerId=\{s\.viewer \|\| undefined\} viewerCount=\{s\.people > 1/);
  });
  it('is complete in three languages, without dashes', () => {
    const keys = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keys(v).map((x) => `${k}.${x}`) : [k]));
    for (const set of [EVENTS, EVENT, PASS, ROOM]) for (const l of ['fr', 'es'] as const) expect(keys(set[l])).toEqual(keys(set.en));
    for (const f of ['copy', 'eventCopy', 'passCopy', 'roomCopy']) expect(readFileSync(`app/events/${f}.ts`, 'utf8'), f).not.toMatch(/[–—]/);
  });
});
