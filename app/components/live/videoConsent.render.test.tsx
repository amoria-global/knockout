import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WISH_VIDEO_CONSENT } from '@/lib/live/types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const sendVideoWish = vi.fn();
vi.mock('@/lib/live/api', () => ({ sendVideoWish: (...a: unknown[]) => sendVideoWish(...a) }));

import { WishComposer } from './WishComposer';
import VideoMessageRecorder from '../VideoMessageRecorder';

/** The social media agreement is the last step of sending a video: it appears after Send, and nothing goes before it is given. */
let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  sendVideoWish.mockReset().mockResolvedValue(undefined);
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const btn = (t: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.includes(t)) as HTMLButtonElement;
const step = () => document.querySelector('[data-testid="video-consent"]') as HTMLElement | null;
const click = (b: HTMLElement) => act(async () => b.click());

describe('a video wish', () => {
  const open = async () => {
    await act(async () => root.render(<WishComposer eventId="e1" kind="video" account={{ name: 'Aline' } as never} getFingerprint={async () => 'fp'} onClose={vi.fn()} />));
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [new File(['v'], 'v.mp4', { type: 'video/mp4' })], configurable: true });
    await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
  };

  it('asks nothing about consent until Send is tapped, and not while something is missing', async () => {
    await open();
    expect(document.body.textContent).not.toContain(WISH_VIDEO_CONSENT);
    await click(btn('Send wish'));
    expect(document.body.textContent).toContain('Choose who can see your wish.');
    expect(step()).toBeNull();
  });

  it('asks after Send, keeps the video on Go back, and sends once on Agree and send', async () => {
    await open();
    await click(document.querySelector('input[type="radio"]') as HTMLElement);
    await click(btn('Send wish'));
    expect(step()!.textContent).toContain(WISH_VIDEO_CONSENT);
    expect(step()!.querySelector('input')).toBeNull();
    expect(document.activeElement).toBe(step());
    expect(sendVideoWish).not.toHaveBeenCalled();

    await click(btn('Go back'));
    expect(step()).toBeNull();
    expect(document.querySelector('video')).not.toBeNull();
    expect(sendVideoWish).not.toHaveBeenCalled();

    await click(btn('Send wish'));
    const agree = btn('Agree and send');
    await act(async () => { agree.click(); agree.click(); });
    expect(sendVideoWish).toHaveBeenCalledTimes(1);
    expect(sendVideoWish.mock.calls[0]).toMatchObject(['e1', { name: 'Aline', visibility: 'public', consent: true }]);
    expect(document.body.textContent).toContain('Wish sent');
  });

  it('asks again when a failed wish is sent a second time', async () => {
    sendVideoWish.mockRejectedValueOnce(new Error('No connection'));
    await open();
    await click(document.querySelector('input[type="radio"]') as HTMLElement);
    await click(btn('Send wish'));
    await click(btn('Agree and send'));
    expect(document.body.textContent).toContain('No connection');
    expect(step()).toBeNull();
    await click(btn('Send wish'));
    await click(btn('Agree and send'));
    expect(sendVideoWish).toHaveBeenCalledTimes(2);
  });

  it('Escape in the last step goes back to the wish and does not close it', async () => {
    const onClose = vi.fn();
    await act(async () => root.render(<WishComposer eventId="e1" kind="video" account={{ name: 'Aline' } as never} getFingerprint={async () => 'fp'} onClose={onClose} />));
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [new File(['v'], 'v.mp4', { type: 'video/mp4' })], configurable: true });
    await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
    await click(document.querySelector('input[type="radio"]') as HTMLElement);
    await click(btn('Send wish'));
    await act(async () => { step()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
    expect(step()).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('the recorder of the live chat and the event page', () => {
  class FakeRecorder {
    static isTypeSupported = () => true;
    state = 'inactive';
    mimeType = 'video/mp4';
    ondataavailable?: (e: { data: Blob }) => void;
    onstop?: () => void;
    start() { this.state = 'recording'; }
    stop() { this.state = 'inactive'; this.ondataavailable?.({ data: new Blob(['v'], { type: 'video/mp4' }) }); this.onstop?.(); }
  }
  const record = async (props: { askConsent?: boolean }) => {
    const onSend = vi.fn();
    const onClose = vi.fn();
    vi.stubGlobal('MediaRecorder', FakeRecorder);
    for (const k of ['getTracks', 'getVideoTracks', 'getAudioTracks'] as const) MediaStream.prototype[k] = () => []; // missing here
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => new MediaStream() }, configurable: true });
    HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never; // no drawing here, so the camera itself is recorded
    HTMLMediaElement.prototype.play = vi.fn(async () => undefined);
    vi.useFakeTimers();
    await act(async () => root.render(<VideoMessageRecorder onClose={onClose} onSend={onSend} maxSeconds={90} {...props} />));
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    await click(document.querySelector('[aria-label="Record"]') as HTMLElement);
    for (let i = 0; i < 5; i += 1) await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    await click(document.querySelector('[aria-label="Stop"]') as HTMLElement);
    return { onSend, onClose };
  };

  it('asks after Send Video, keeps the recording on Go back, and sends only on Agree and send', async () => {
    const { onSend, onClose } = await record({ askConsent: true });
    expect(step()).toBeNull();
    expect(btn('Send Video').disabled).toBe(false);
    await click(btn('Send Video'));
    expect(step()!.textContent).toContain(WISH_VIDEO_CONSENT);
    expect(onSend).not.toHaveBeenCalled();
    await click(btn('Go back'));
    expect(onClose).not.toHaveBeenCalled();
    await click(btn('Send Video'));
    await click(btn('Agree and send'));
    expect(onSend).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('is asked for by both places a viewer opens it', async () => {
    const { readFileSync } = await import('node:fs');
    for (const f of ['app/pages/events/live-stream.tsx', 'app/wishes/Table.tsx']) {
      const uses = readFileSync(f, 'utf8').match(/<(VideoMessageRecorder|Camera)\b[\s\S]*?\/>/g) ?? [];
      expect(uses.length, f).toBeGreaterThan(0);
      uses.forEach((u) => expect(u, f).toContain('askConsent'));
    }
  });
});
