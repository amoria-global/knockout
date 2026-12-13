import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from './client';

/**
 * A refusal with an HTTP error status used to lose its body, so errorCode, code, canUnlock and alreadyPurchased never
 * reached the callers: the "already purchased" branch of the checkout could not run, and an in-progress or archived
 * answer had to be recognised by its wording. The body now rides along, as it already did for an action: 0 answer.
 */
function answer(status: number, body: unknown) {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
    })));
}

afterEach(() => vi.unstubAllGlobals());

describe('an HTTP error answer', () => {
    it('keeps its body so callers can read the code', async () => {
        answer(400, { action: 0, code: 'IN_PROGRESS', message: 'A payment is already waiting.' });
        const res = await new ApiClient().post<{ code?: string }>('/api/remote/x', {}, { skipAuth: true, retries: 0 });
        expect(res.success).toBe(false);
        expect(res.statusCode).toBe(400);
        expect(res.error).toBe('A payment is already waiting.');
        expect(res.data?.code).toBe('IN_PROGRESS');
    });

    it('keeps a 409 already-purchased list', async () => {
        answer(409, { action: 0, message: 'You already own some of these.', alreadyPurchased: ['p1'] });
        const res = await new ApiClient().post<{ alreadyPurchased?: string[] }>('/api/remote/x', {}, { skipAuth: true, retries: 0 });
        expect(res.data?.alreadyPurchased).toEqual(['p1']);
    });
});
