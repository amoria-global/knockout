// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { sendWishVideo } from './sendVideo';

afterEach(() => vi.unstubAllGlobals());

/** The server keeps a video without this field for the host alone, and such a wish can never be approved for the screen. */
it('tells the server whether the video may go up on the event screen', async () => {
  const sent: FormData[] = [];
  vi.stubGlobal('XMLHttpRequest', class { upload = {}; status = 200; responseText = '{"action":1}'; onload = () => {}; open() {} send(f: FormData) { sent.push(f); this.onload(); } });
  const video = new Blob(['x'], { type: 'video/mp4' });
  await sendWishVideo('e1', { name: 'Grace', video, visibility: 'public', fingerprint: 'f' });
  await sendWishVideo('e1', { name: 'Grace', video, visibility: 'private', fingerprint: 'f' });
  expect(sent.map((f) => f.get('visibility'))).toEqual(['public', 'private']);
  expect(sent[0].get('consent')).toBe('true');
});
