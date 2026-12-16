import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();

vi.mock('@/lib/api/client', () => ({
  apiClient: { post: (...a: unknown[]) => post(...a) },
}));

import { createPublicDonation } from './route';

beforeEach(() => {
  post.mockReset().mockResolvedValue({ success: true, data: { id: 'd-1' } });
});

describe('createPublicDonation (MNY-24)', () => {
  it('never retries the create on its own and sends an Idempotency-Key', async () => {
    await createPublicDonation({ amount: '1000' });
    const [, , opts] = post.mock.calls[0];
    expect(opts.retries).toBe(0);
    expect(opts.skipAuth).toBe(true);
    expect(opts.headers['Idempotency-Key']).toMatch(/\S{8,}/);
  });

  it('a deliberate retry of the same submit passes the same key', async () => {
    await createPublicDonation({ amount: '1000', idempotencyKey: 'k-1' });
    await createPublicDonation({ amount: '1000', idempotencyKey: 'k-1' });
    expect(post.mock.calls[0][2].headers['Idempotency-Key']).toBe('k-1');
    expect(post.mock.calls[1][2].headers['Idempotency-Key']).toBe('k-1');
  });

  it('two separate submits get different keys', async () => {
    await createPublicDonation({ amount: '1000' });
    await createPublicDonation({ amount: '1000' });
    expect(post.mock.calls[0][2].headers['Idempotency-Key']).not.toBe(post.mock.calls[1][2].headers['Idempotency-Key']);
  });
});
