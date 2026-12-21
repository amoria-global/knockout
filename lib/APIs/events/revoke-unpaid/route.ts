/**
 * Revoke Unpaid Event API
 * POST /api/remote/customer/events/{id}/revoke-unpaid
 */

import { apiClient } from '@/lib/api/client';
import type { ApiResponse } from '@/lib/api/types';

export interface RevokeUnpaidResponse {
  action: number;
  message: string;
}

/**
 * Revoke an unpaid event (payment failed in booking wizard)
 */
export async function revokeUnpaidEvent(eventId: string): Promise<ApiResponse<RevokeUnpaidResponse>> {
  return apiClient.post<RevokeUnpaidResponse>(
    `/api/remote/customer/events/${eventId}/revoke-unpaid`,
    undefined,
    { retries: 0 }
  );
}

// The backend answers 409 with this code under both `code` and `errorCode` (PaymentInProgressException).
const IN_PROGRESS = 'IN_PROGRESS';

export type RevokeOutcome = 'revoked' | 'prompt-live' | 'failed';

/**
 * Revoke only as a clean-up, never as a verdict on the payment. The server refuses (409, code IN_PROGRESS) while a
 * prompt may still be approved on the buyer's phone; that answer means "do not tell the buyer it failed". Anything else
 * that is not a success leaves the event for the server's own expiry (EVT-06, docs/PAYMENTS.md).
 */
export async function revokeUnpaidOutcome(eventId: string): Promise<RevokeOutcome> {
  const res = await revokeUnpaidEvent(eventId);
  const body = (res.data ?? {}) as { code?: string; errorCode?: string };
  if (res.statusCode === 409 || body.code === IN_PROGRESS || body.errorCode === IN_PROGRESS) {
    return 'prompt-live';
  }
  return res.success ? 'revoked' : 'failed';
}
