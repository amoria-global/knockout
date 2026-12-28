// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { calendarFile, freeDays } from './days';
import { forget, keep, kept, type Kept } from './kept';

const full: Kept = { date: '2027-01-16', packageId: 'p1', photos: 10, videos: 0, title: 'Wedding, 16 January', kind: 'Wedding', start: '09:00', end: '', place: 'Kigali', venue: '', guests: 120, words: '', plan: 'half' };
describe('booking made easy', () => {
  beforeEach(() => sessionStorage.clear());
  it('offers the next Saturdays the photographer is free, never today', () => {
    const saturday = new Date(2027, 0, 2);
    expect(freeDays(() => false, 3, 6, saturday)).toEqual(['2027-01-09', '2027-01-16', '2027-01-23']);
    expect(freeDays((d) => d === '2027-01-09', 2, 6, saturday)).toEqual(['2027-01-16', '2027-01-23']);
    expect(freeDays(() => true, 3, 6, saturday)).toEqual([]);
  });
  it('keeps what was filled in for each photographer, without a day that has passed', () => {
    keep('a', full);
    expect(kept('a', '2027-01-01')).toEqual(full);
    expect(kept('b')).toBeNull();
    expect(kept('a', '2027-02-01')?.date).toBe('');
    forget('a'); expect(kept('a')).toBeNull();
    sessionStorage.setItem('ck-booking:a', '{broken'); expect(kept('a')).toBeNull();
  });
  it('writes a calendar entry that ends the next day when the party goes past midnight', () => {
    const f = calendarFile({ title: 'Wedding, Aline; Eric', day: '2027-01-16', start: '18:00', end: '02:00', place: 'Kigali' });
    expect(f).toContain('DTSTART;TZID=Africa/Kigali:20270116T180000'); expect(f).toContain('DTEND;TZID=Africa/Kigali:20270117T020000'); expect(f).toContain('SUMMARY:Wedding\\, Aline\\; Eric');
    expect(calendarFile({ title: 'x', day: '2027-01-16', start: '09:00' })).toContain('DTEND;TZID=Africa/Kigali:20270116T235900');
  });
});
