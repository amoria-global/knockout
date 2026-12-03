/** How long the /api/remote proxy waits for the backend, by path under api/remote/. */

export const REQUEST_TIMEOUT_MS = 30_000;

/**
 * Calls that wait on an AI model: reading a price list photo or PDF routinely takes longer than 30
 * seconds, and cutting it off showed photographers "This operation was aborted".
 */
const SLOW_PATHS: { pattern: RegExp; timeoutMs: number }[] = [
  { pattern: /^photographer\/packages\/ai-extract$/, timeoutMs: 120_000 },
];

export function timeoutForPath(path: string): number {
  return SLOW_PATHS.find(p => p.pattern.test(path))?.timeoutMs ?? REQUEST_TIMEOUT_MS;
}
