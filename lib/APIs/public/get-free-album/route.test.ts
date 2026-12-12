import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.fn();
vi.mock('@/lib/api/client', () => ({ apiClient: { get: (...a: unknown[]) => get(...a), post: vi.fn() } }));

import { getPublicFreeAlbum } from './route';

/** A public free album opens from the link alone: its own route, no session cookie, no auth header. */
describe('getPublicFreeAlbum', () => {
  beforeEach(() => get.mockReset());

  it('calls the open route with the link token and sends no credentials', async () => {
    get.mockResolvedValue({ success: true, data: { data: { id: 'a1', photos: [] } } });
    const res = await getPublicFreeAlbum('pabc 23');
    expect(get.mock.calls[0][0]).toBe('/api/remote/public/albums/free/public/pabc%2023');
    expect(get.mock.calls[0][1]).toMatchObject({ skipAuth: true });
    expect(get.mock.calls[0][1]).not.toHaveProperty('credentials');
    expect(res.data?.id).toBe('a1');
  });
});
