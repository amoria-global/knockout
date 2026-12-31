'use client';
import { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api/client';

let asked: Promise<boolean> | null = null;
/**
 * Whether a booking made now is answered and signed before it is paid (GET /api/remote/public/platform/config). No answer means "as usual":
 * the server leaves the payment out by itself when a contract comes first, so nobody can pay too early.
 */
export function contractFirst(): Promise<boolean> {
  asked ??= apiClient.get<{ booking?: { contractFirst?: boolean } }>('/api/remote/public/platform/config', { skipAuth: true, retries: 1 })
    .then((r) => { if (!r.success) asked = null; return r.success && r.data?.booking?.contractFirst === true; })
    .catch(() => { asked = null; return false; });
  return asked;
}

export function useContractFirst(wanted: boolean): boolean {
  const [first, setFirst] = useState(false);
  useEffect(() => { let here = true; if (wanted) void contractFirst().then((x) => { if (here) setFirst(x); }); return () => { here = false; }; }, [wanted]);
  return first;
}
