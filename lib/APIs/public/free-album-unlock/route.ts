/**
 * Unlock an archived FREE album by paying the archive fee. A viewer has no account, so both calls
 * are public and keyed by the album's code or public link token.
 * POST /api/remote/public/albums/free/unlock-quote    { code }
 * POST /api/remote/public/albums/free/unlock-payment  { code, email?, phone, telecomProvider, paymentMethod, redirectUrl, country }
 * The price is never sent: the server charges the configured archive fee.
 */

import { apiClient } from '@/lib/api/client';
import type { ApiResponse } from '@/lib/api/types';
import type { XentriPayResponse } from '@/lib/APIs/payments/xentripay';

export interface FreeAlbumUnlockQuote {
  fee: number;
  currency: string;
}

export interface FreeAlbumUnlockRequest {
  code: string;
  email?: string;
  phone?: string;
  telecomProvider?: string;
  paymentMethod: string;
  redirectUrl?: string;
  country?: string;
}

/** True when a response says the free album is archived (and so can be unlocked). */
export function isArchivedMessage(message?: string | null): boolean {
  return !!message && /archived/i.test(message);
}

function unwrap<T>(response: ApiResponse<T>): ApiResponse<T> {
  if (response.success && response.data) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = response.data as any;
    if (raw?.data && typeof raw.data === 'object') response.data = raw.data as T;
  }
  return response;
}

export async function getFreeAlbumUnlockQuote(code: string): Promise<ApiResponse<FreeAlbumUnlockQuote>> {
  return unwrap(
    await apiClient.post<FreeAlbumUnlockQuote>(
      '/api/remote/public/albums/free/unlock-quote',
      { code },
      { skipAuth: true, retries: 1 },
    ),
  );
}

export async function initiateFreeAlbumUnlock(data: FreeAlbumUnlockRequest): Promise<ApiResponse<XentriPayResponse>> {
  // No retry: a retry after an ambiguous outcome could charge twice (docs/PAYMENTS.md rule 2).
  return apiClient.post<XentriPayResponse>('/api/remote/public/albums/free/unlock-payment', data, {
    skipAuth: true,
    retries: 0,
  });
}
