import { beforeEach, describe, expect, it, vi } from 'vitest';

let signedIn = false;
const post = vi.fn();

vi.mock('@/lib/api/client', () => ({
  isAuthenticated: () => signedIn,
  apiClient: { get: vi.fn(), post: (...a: unknown[]) => post(...a), delete: vi.fn() },
}));

import { reportStreamContent, reportStreamIssue } from './route';

const ID = '33333333-3333-3333-3333-333333333333';

beforeEach(() => {
  signedIn = false;
  post.mockReset().mockResolvedValue({ success: true, data: { action: 1, message: 'ok' } });
});

describe('reportStreamContent (EVT-11)', () => {
  it('a signed-in viewer reports the stream through the moderation route with the STREAM target', async () => {
    signedIn = true;
    await reportStreamContent(ID, 'Hate speech');
    const [url, body, opts] = post.mock.calls[0];
    expect(url).toBe('/api/remote/customer/moderation/reports');
    expect(body).toEqual({ targetType: 'STREAM', targetId: ID, reason: 'Hate speech' });
    expect(opts.retries).toBe(0);
  });

  it('a guest reports as their viewer record and device, with no session and no retry', async () => {
    await reportStreamContent(ID, 'Hate speech', { viewerId: 'v-1', deviceFingerprint: 'fp-1' });
    const [url, body, opts] = post.mock.calls[0];
    expect(url).toBe(`/api/remote/public/events/${ID}/report`);
    expect(body).toEqual({ viewerId: 'v-1', deviceFingerprint: 'fp-1', reason: 'Hate speech' });
    expect(opts).toMatchObject({ retries: 0, skipAuth: true });
  });

  it('with nobody to vouch for the report, sends nothing and says how to report', async () => {
    const res = await reportStreamContent(ID, 'Hate speech');
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/sign in/i);
    expect(post).not.toHaveBeenCalled();
    await reportStreamContent(ID, 'Hate speech', { viewerId: 'v-1', deviceFingerprint: '' });
    expect(post).not.toHaveBeenCalled();
  });
});

describe('reportStreamIssue (playback problem)', () => {
  it('is never retried, so one tap files one report', async () => {
    signedIn = true;
    await reportStreamIssue(ID, 'No audio');
    expect(post.mock.calls[0][2].retries).toBe(0);
  });

  it('sends nothing for a signed-out viewer and says so', async () => {
    const res = await reportStreamIssue(ID, 'No audio');
    expect(res.success).toBe(false);
    expect(post).not.toHaveBeenCalled();
  });
});
