import { describe, expect, it } from 'vitest';
import type { PublicEvent } from '@/lib/APIs/public/get-events/route';
import { readLive } from './liveNow';

const now = new Date('2026-12-25T18:00:00+02:00').getTime();
const ev = (o: Partial<PublicEvent>) => ({ id: 'a', title: 'A', eventDate: '2026-12-25', eventStatus: 'PUBLISHED', hasLiveStream: true, eventVisibility: 'PUBLIC', ...o }) as PublicEvent;

describe('what the page says is live', () => {
  it('is live when the stream is on air, and never for a private event', () => {
    expect(readLive([ev({ eventStatus: 'ONGOING' })], now, new Map()).phase).toBe('live');
    expect(readLive([ev({ streamStatus: 'connected' })], now, new Map()).phase).toBe('live');
    expect(readLive([ev({ eventStatus: 'ONGOING', eventVisibility: 'PRIVATE' })], now, new Map())).toEqual({ phase: 'none', items: [] });
  });
  it('is soon only inside the hour before a known start time', () => {
    expect(readLive([ev({ startTime: '18:40:00' })], now, new Map()).phase).toBe('soon');
    expect(readLive([ev({ startTime: '21:00:00' })], now, new Map()).phase).toBe('none');
    expect(readLive([ev({ startTime: null as never })], now, new Map()).phase).toBe('none');
  });
  it('shows every live event, and live wins over soon', () => {
    const r = readLive([ev({ id: 'a', eventStatus: 'ONGOING' }), ev({ id: 'b', startTime: '18:30:00' }), ev({ id: 'c', streamStatus: 'live' })], now, new Map());
    expect([r.phase, r.items.map((i) => i.id)]).toEqual(['live', ['a', 'c']]);
  });
  it('clears as soon as the stream ends, and says goodbye only to somebody who saw it live', () => {
    const seen = new Map();
    readLive([ev({ eventStatus: 'ONGOING' })], now, seen);
    const over = [ev({ eventStatus: 'AWAITING_REVIEW', streamStatus: 'ended' })];
    expect(readLive(over, now + 25_000, seen).phase).toBe('ended');
    expect(readLive(over, now + 11 * 60_000, seen).phase).toBe('none');
    expect(readLive(over, now, new Map()).phase).toBe('none');
  });
});
