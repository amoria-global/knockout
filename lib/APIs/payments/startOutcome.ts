/**
 * Did a payment start that did not come back clean leave the outcome UNKNOWN?
 *
 * A buyer's phone may already show the prompt even though our request failed, so an unknown outcome must never end on
 * a form with a Pay button (docs/PAYMENTS.md rule 2: a timeout is not a failure). Unknown means: the backend said so
 * (code AMBIGUOUS or IN_PROGRESS, HTTP 202), our own proxy or the gateway in front of the backend gave up (408, 502,
 * 504), or the request never got an answer (timeout, dropped connection). A definite refusal from the backend (a wrong
 * phone number, an amount too low) is NOT unknown: the buyer can fix it and try again.
 */
export interface StartResponseLike {
  success?: boolean;
  error?: string;
  statusCode?: number;
  data?: unknown;
}

const UNKNOWN_CODES = new Set(['AMBIGUOUS', 'IN_PROGRESS']);
const UNKNOWN_STATUS = new Set([202, 408, 502, 504]);
/** What our own client and proxy say when no answer arrived. Lower case. */
const NO_ANSWER = /timed out|took too long|unable to connect|network error|networkerror|network request failed|failed to fetch|connection dropped/;

export function isUnknownStartOutcome(response: StartResponseLike | null | undefined, thrown?: unknown): boolean {
  if (thrown !== undefined) {
    const text = (thrown instanceof Error ? thrown.message : String(thrown)).toLowerCase();
    return NO_ANSWER.test(text);
  }
  if (!response || response.success) return false;
  const body = (response.data ?? {}) as { code?: unknown; errorCode?: unknown };
  if (typeof body.code === 'string' && UNKNOWN_CODES.has(body.code)) return true;
  if (typeof body.errorCode === 'string' && UNKNOWN_CODES.has(body.errorCode)) return true;
  if (typeof response.statusCode === 'number' && UNKNOWN_STATUS.has(response.statusCode)) return true;
  return NO_ANSWER.test((response.error ?? '').toLowerCase());
}
