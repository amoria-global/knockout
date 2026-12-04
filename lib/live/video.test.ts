import { describe, expect, it } from 'vitest';
import { recorderMimeType, videoExtension, videoFileName } from './video';

describe('video wish files', () => {
  it('names a recording for what is inside it', () => {
    expect(videoExtension('video/mp4')).toBe('mp4');
    expect(videoExtension('video/mp4;codecs=avc1')).toBe('mp4');
    expect(videoExtension('video/quicktime')).toBe('mov');
    expect(videoExtension('video/webm;codecs=vp9,opus')).toBe('webm');
    expect(videoExtension(undefined)).toBe('webm');
    expect(videoFileName('video/mp4', 5)).toBe('wish-5.mp4');
  });
  it('prefers MP4 when the browser can record it, else WebM', () => {
    expect(recorderMimeType((t) => t.startsWith('video/mp4'))).toBe('video/mp4;codecs=avc1.42E01E,mp4a.40.2');
    expect(recorderMimeType((t) => t === 'video/webm;codecs=vp9,opus' || t === 'video/webm')).toBe('video/webm;codecs=vp9,opus');
    expect(recorderMimeType(() => false)).toBeUndefined();
  });
});
