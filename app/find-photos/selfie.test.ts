import { afterEach, describe, expect, it, vi } from 'vitest';
import { asJpeg } from './selfie';

describe('a chosen photo before the search', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('goes as it is when it is readable anyway, and is refused when nobody could read it', async () => {
    vi.stubGlobal('createImageBitmap', () => Promise.reject(new Error('cannot decode')));
    const jpg = new File(['x'], 'a.jpg', { type: 'image/jpeg' });
    expect(await asJpeg(jpg)).toBe(jpg);
    expect(await asJpeg(new File(['x'], 'a.heic', { type: 'image/heic' }))).toBeNull();
    expect(await asJpeg(new File(['x'], 'a.webp', { type: 'image/webp' }))).toBeNull();
  });
});
