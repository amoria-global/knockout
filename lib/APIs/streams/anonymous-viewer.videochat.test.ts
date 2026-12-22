import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();
vi.mock('@/lib/api/client', () => ({ apiClient: { post: (...a: unknown[]) => post(...a) } }));

import { sendAnonymousVideoChat } from './anonymous-viewer';

/** A live chat video message carries the sender's agreement as proof, only when they ticked it. */
describe('sendAnonymousVideoChat', () => {
  beforeEach(() => post.mockReset().mockResolvedValue({ success: true }));
  const file = new File(['x'], 'm.webm', { type: 'video/webm' });
  const sent = () => post.mock.calls[0][1] as FormData;

  it('sends consent=true when the sender agreed', async () => {
    await sendAnonymousVideoChat('evt-1', 'viewer-1', file, 'fp', true);
    expect(post.mock.calls[0][0]).toBe('/api/remote/public/events/evt-1/chats/video');
    expect(sent().get('consent')).toBe('true');
    expect(sent().get('viewerId')).toBe('viewer-1');
  });

  it('sends no consent field when none was given, so nothing false is recorded', async () => {
    await sendAnonymousVideoChat('evt-1', 'viewer-1', file, 'fp');
    expect(sent().has('consent')).toBe(false);
  });
});
