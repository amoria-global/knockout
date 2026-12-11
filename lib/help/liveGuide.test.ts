import { describe, expect, it } from 'vitest';
import { LIVE_PROBLEMS, OBS_STEPS, QUALITY_ROWS } from './liveGuide';

describe('livestream guide content', () => {
  it('tells OBS hosts the WHIP settings the app tells them', () => {
    const all = OBS_STEPS.join(' ');
    expect(all).toContain('Service to "WHIP"');
    expect(all).toContain('Bearer Token empty');
  });
  it('has the four output rows the app shows', () => {
    expect(QUALITY_ROWS.map((r) => r.bitrate)).toEqual(['1500 Kbps', '2500 Kbps', '4000 Kbps', '6000 Kbps']);
  });
  it('uses no en or em dashes in what users read', () => {
    expect(JSON.stringify([OBS_STEPS, QUALITY_ROWS, LIVE_PROBLEMS])).not.toMatch(/[–—]/);
  });
});
