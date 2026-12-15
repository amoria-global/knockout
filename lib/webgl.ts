/**
 * Can this browser make a WebGL context? Some cannot: hardware acceleration off, a locked-down or very old device, a
 * privacy browser, a headless crawler. Mounting a 3D canvas there throws "Error creating WebGL context" as an unhandled
 * error. That is expected input, not a bug, so the 3D scene is only mounted where it can work, and the page is whole
 * without it. The answer cannot change within a visit, so it is worked out once.
 */
let cached: boolean | null = null;

export function supportsWebGL(): boolean {
  if (cached !== null) return cached;
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    cached = !!(canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
  } catch {
    cached = false;
  }
  return cached;
}

/** For tests: forget the remembered answer. */
export function resetWebGLCheck(): void {
  cached = null;
}
