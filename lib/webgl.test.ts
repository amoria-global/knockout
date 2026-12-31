import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetWebGLCheck, supportsWebGL } from './webgl';

/**
 * A browser that cannot make a WebGL context threw "Error creating WebGL context" from the About page's 3D globe as an
 * unhandled error (Sentry CONNEKYT-LANDING-N). The scene is only mounted where a context can be made.
 */
describe('supportsWebGL', () => {
  beforeEach(() => resetWebGLCheck());
  afterEach(() => vi.restoreAllMocks());

  const canvasWith = (getContext: (kind: string) => unknown) =>
    vi.spyOn(document, 'createElement').mockReturnValue({ getContext } as unknown as HTMLCanvasElement);

  it('is true when a context can be made', () => {
    canvasWith((kind) => (kind === 'webgl2' ? {} : null));
    expect(supportsWebGL()).toBe(true);
  });

  it('falls back to the older context names', () => {
    canvasWith((kind) => (kind === 'experimental-webgl' ? {} : null));
    expect(supportsWebGL()).toBe(true);
  });

  it('is false when no context can be made', () => {
    canvasWith(() => null);
    expect(supportsWebGL()).toBe(false);
  });

  it('is false, never an error, when asking throws', () => {
    canvasWith(() => {
      throw new Error('blocked');
    });
    expect(supportsWebGL()).toBe(false);
  });

  it('asks once and remembers', () => {
    const spy = canvasWith(() => ({}));
    supportsWebGL();
    supportsWebGL();
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
