/**
 * Public Donations API
 * POST /api/remote/public/donations
 */

import { apiClient } from '@/lib/api/client';
import { API_ENDPOINTS } from '@/lib/api/config';
import type { ApiResponse } from '@/lib/api/types';

export interface PublicDonationRequest {
  amount: string;
  currencyId?: string;
  donorName?: string;
  donorEmail?: string;
  message?: string;
  paymentMethod?: string;
  eventId?: string;
  /** Replay handle. A retry of the same submit passes the same key so the server returns the first donation. */
  idempotencyKey?: string;
}

export interface PublicDonationResponse {
  id: string;
  amount: number;
  currencyId: string;
  donorName: string;
  donorEmail: string;
  message: string;
  paymentMethod: string;
  status: string;
  createdAt: string;
}

function newIdempotencyKey(): string {
  const c = typeof crypto !== 'undefined' ? crypto : undefined;
  return c && 'randomUUID' in c ? c.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Submit a public donation (no auth required)
 * Uses query parameters as per backend API
 */
export async function createPublicDonation(data: PublicDonationRequest): Promise<ApiResponse<PublicDonationResponse>> {
  const queryParams = new URLSearchParams();
  queryParams.append('amount', data.amount);
  if (data.currencyId) queryParams.append('currencyId', data.currencyId);
  if (data.donorName) queryParams.append('donorName', data.donorName);
  if (data.donorEmail) queryParams.append('donorEmail', data.donorEmail);
  if (data.message) queryParams.append('message', data.message);
  if (data.paymentMethod) queryParams.append('paymentMethod', data.paymentMethod);
  if (data.eventId) queryParams.append('eventId', data.eventId);

  return apiClient.post<PublicDonationResponse>(
    `${API_ENDPOINTS.PUBLIC.DONATIONS}?${queryParams.toString()}`,
    undefined,
    {
      skipAuth: true,
      // Never auto-retry a create: a dropped answer would leave a second pending donation. The key lets a deliberate retry
      // of the same submit reach the first row (the server replays it while it is still pending).
      retries: 0,
      headers: { 'Idempotency-Key': data.idempotencyKey || newIdempotencyKey() },
    }
  );
}
