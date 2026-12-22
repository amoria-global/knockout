import { beforeEach, describe, expect, it, vi } from 'vitest';

let signedIn = false;
const post = vi.fn();

vi.mock('@/lib/api/client', () => ({
  isAuthenticated: () => signedIn,
  apiClient: { get: vi.fn(), post: (...a: unknown[]) => post(...a), delete: vi.fn() },
}));

import { sendStreamVideoChat } from './route';

const ID = '22222222-2222-2222-2222-222222222222';
const clip = () => new File([new Uint8Array([1, 2, 3])], 'video-message.webm', { type: 'video/webm' });

beforeEach(() => {
  signedIn = false;
  post.mockReset().mockResolvedValue({ success: true, data: { action: 1 } });
});

describe('sendStreamVideoChat (a signed-in viewer sending a video message)', () => {
  it('posts to the customer route any signed-in viewer can use, not the owner-only coordinator route', async () => {
    signedIn = true;
    await sendStreamVideoChat(ID, clip(), undefined, true);
    const [url] = post.mock.calls[0];
    expect(url).toBe(`/api/remote/customer/events/${ID}/chats/video`);
    expect(url).not.toContain('coordinator');
  });

  it('sends the ticked agreement as the stored proof, and nothing when it was not given', async () => {
    signedIn = true;
    await sendStreamVideoChat(ID, clip(), undefined, true);
    const agreed = post.mock.calls[0][1] as FormData;
    expect(agreed.get('consent')).toBe('true');
    expect(agreed.get('video')).toBeInstanceOf(File);

    post.mockClear();
    await sendStreamVideoChat(ID, clip());
    expect((post.mock.calls[0][1] as FormData).has('consent')).toBe(false);
  });

  it('sends nothing when signed out', async () => {
    const res = await sendStreamVideoChat(ID, clip(), undefined, true);
    expect(res.success).toBe(false);
    expect(post).not.toHaveBeenCalled();
  });
});
