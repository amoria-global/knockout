import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();
vi.mock('@/lib/api/client', () => ({ apiClient: { post: (...a: unknown[]) => post(...a) } }));

import { revokeUnpaidOutcome } from './route';

beforeEach(() => post.mockReset());

describe('revokeUnpaidOutcome (EVT-06)', () => {
  it('a live prompt (409) is never reported as a failed payment', async () => {
    post.mockResolvedValue({ success: false, statusCode: 409, data: { code: 'IN_PROGRESS' } });
    expect(await revokeUnpaidOutcome('e1')).toBe('prompt-live');
  });
  it('the code alone is enough, whatever the status', async () => {
    post.mockResolvedValue({ success: false, data: { errorCode: 'IN_PROGRESS' } });
    expect(await revokeUnpaidOutcome('e1')).toBe('prompt-live');
  });
  it('the 409 body the backend really sends (code and errorCode IN_PROGRESS) is a live prompt', async () => {
    post.mockResolvedValue({ success: false, statusCode: 409, data: { action: 0, code: 'IN_PROGRESS', errorCode: 'IN_PROGRESS' } });
    expect(await revokeUnpaidOutcome('e1')).toBe('prompt-live');
  });
  it('a clean revoke is revoked and any other failure is left to the server expiry', async () => {
    post.mockResolvedValue({ success: true });
    expect(await revokeUnpaidOutcome('e1')).toBe('revoked');
    post.mockResolvedValue({ success: false, statusCode: 500 });
    expect(await revokeUnpaidOutcome('e1')).toBe('failed');
  });
  it('never retries the revoke on its own', async () => {
    post.mockResolvedValue({ success: true });
    await revokeUnpaidOutcome('e1');
    expect(post.mock.calls[0][2]).toEqual({ retries: 0 });
  });
});
