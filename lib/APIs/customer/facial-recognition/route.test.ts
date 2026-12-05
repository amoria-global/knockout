import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();
vi.mock('@/lib/api/client', () => ({ apiClient: { post: (...a: unknown[]) => post(...a) } }));
vi.mock('@/lib/api/config', () => ({ API_ENDPOINTS: { PUBLIC: { FACE_SEARCH: '/api/remote/public/face-search' } } }));

import { uploadSelfieForRecognition } from './route';

const selfie = new File([new Uint8Array([1])], 'me.jpg', { type: 'image/jpeg' });

describe('Find Photos on one event', () => {
  beforeEach(() => { post.mockReset(); post.mockResolvedValue({ success: true, data: [] }); });
  const url = () => String(post.mock.calls[0][0]);

  it('asks the server to search that event only', async () => {
    await uploadSelfieForRecognition('', selfie, { eventId: 'evt-1' });
    expect(url()).toBe('/api/remote/public/face-search?eventId=evt-1');
  });

  it('searches everything as before with no event', async () => {
    await uploadSelfieForRecognition('', selfie);
    expect(url()).toBe('/api/remote/public/face-search');
  });

  it('lets an invite code decide, so the two never disagree', async () => {
    await uploadSelfieForRecognition('ABC123', selfie, { eventId: 'evt-1' });
    expect(url()).toBe('/api/remote/public/face-search');
  });

  it('keeps the buyer details next to the event', async () => {
    await uploadSelfieForRecognition('', selfie, { buyerId: 'b1', refid: 'r1', eventId: 'evt-1' });
    expect(url()).toBe('/api/remote/public/face-search?buyerId=b1&refid=r1&eventId=evt-1');
  });
});
