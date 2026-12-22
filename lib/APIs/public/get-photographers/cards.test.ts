import { execSync } from 'node:child_process';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/client', () => ({ apiClient: { get } }));
import { getPhotographers } from './route';

const card = {
  id: 'p1', name: 'Aline', avatar: 'a.jpg', pictures: ['cover.jpg', 'one.jpg'], rating: 4.5, reviewCount: 7, completedEvents: 3, city: 'Kigali',
  specialties: ['Weddings'], eventPrice: { amount: 500, currency: 'USD', symbol: '$' }, studioPrice: { amount: 120, currency: 'USD' }, verified: true,
};

describe('the photographer directory', () => {
  beforeEach(() => get.mockResolvedValue({ success: true, data: { content: [card], totalElements: 1, totalPages: 1 } }));

  it('asks the server to filter and sort, and leaves out what is not set', async () => {
    await getPhotographers({ page: 2, size: 12, category: 'all', location: 'Kigali', sort: 'price', minRating: 4, search: undefined });
    expect(get.mock.calls[0][0]).toBe('/api/remote/public/photographers/cards?page=2&size=12&location=Kigali&sort=price&minRating=4');
  });

  it('gives the pages what their cards draw: pictures, both prices and the review count', async () => {
    const p = (await getPhotographers()).data!.content[0];
    expect(p).toMatchObject({ displayName: 'Aline', coverPicture: 'cover.jpg', reviewCount: 7, isVerified: true });
    expect(p.projects?.map((x) => x.projectImage)).toEqual(['one.jpg']);
    expect(p.packages?.map((x) => [x.serviceType, x.price, x.currencyAbbreviation])).toEqual([['OUTDOOR', 500, 'USD'], ['STUDIO', 120, 'USD']]);
  });

  it('a refusal is passed on, not turned into an empty list', async () => {
    get.mockResolvedValue({ success: false, error: 'No.' });
    expect(await getPhotographers()).toMatchObject({ success: false, error: 'No.' });
  });

  it('nothing on the site downloads the full list any more', () => {
    const uses = execSync('git grep -l "photographers/list" -- app lib || true', { encoding: 'utf8' }).split('\n').filter((f) => f && !/test|contract/.test(f));
    expect(uses).toEqual([]);
  });
});
