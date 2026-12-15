/**
 * Verify Recovery Code API
 * POST /api/remote/auth/forgot-password/verify-code
 *
 * An account with no email is sent a short code by SMS instead of a reset link. This swaps that code for the reset token
 * the reset page takes, so both ways of recovering end on the same page.
 */

import { apiClient } from '@/lib/api/client';
import { API_ENDPOINTS } from '@/lib/api/config';
import type { ApiResponse } from '@/lib/api/types';

export interface VerifyRecoveryCodeRequest {
  /** The email or phone number the code was requested for. */
  identifier: string;
  code: string;
}

/** The reset token, under the key the server uses. */
export interface VerifyRecoveryCodeResponse {
  code: string;
}

export async function verifyRecoveryCode(data: VerifyRecoveryCodeRequest): Promise<ApiResponse<VerifyRecoveryCodeResponse>> {
  // Backend expects query parameters, not a body. A wrong code is a plain refusal: nothing here is worth repeating.
  const queryParams = new URLSearchParams({ identifier: data.identifier, code: data.code });
  return apiClient.post<VerifyRecoveryCodeResponse>(
    `${API_ENDPOINTS.AUTH.FORGOT_PASSWORD_VERIFY_CODE}?${queryParams}`,
    undefined,
    { skipAuth: true, retries: 0 },
  );
}
