import { describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/api/client', () => ({ apiClient: {} })); vi.mock('@/lib/APIs/photographers/update-profile/route', () => ({}));
import { journeyFrom, wantsStudio } from './journey';

const whole = { profilePicture: 'a', address: 'Kigali', specialties: [{}], projects: [{ projectImage: 'b' }] };
describe('who is asked to finish', () => {
  it('nobody whose profile can be looked at, with or without a price list', () => { expect(journeyFrom(whole).stage).toBe('WAITING'); expect(wantsStudio(journeyFrom(whole))).toBe(false); });
  it('a piece of work without a picture is not work', () => expect(journeyFrom({ ...whole, projects: [{ projectImage: ' ' }] })).toMatchObject({ stage: 'UNFINISHED', needs: ['WORK'] }));
  it('an accepted photographer is left alone, unless something the public page needs is gone', () => { expect(wantsStudio(journeyFrom({ ...whole, projects: [], profileReviewStatus: 'ACCEPTED' }))).toBe(false); expect(journeyFrom({ ...whole, address: '', profileReviewStatus: 'ACCEPTED' }).stage).toBe('HIDDEN'); });
  it('nobody is stopped when nobody can say', () => expect(wantsStudio(null)).toBe(false));
});
