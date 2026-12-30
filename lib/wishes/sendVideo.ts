import { videoFileName } from '@/lib/live/video';

const apiBase = () => (typeof window !== 'undefined' && process.env.NODE_ENV === 'production' ? '/api/proxy' : (process.env.NEXT_PUBLIC_API_URL || 'https://backend.connekyt.com'));

/**
 * Sends a video wish and says how far it is. Rejects with the words of the server, or with "offline" when the line broke; the caller keeps the
 * video then, so nobody has to record it twice. It is never sent again by itself: the first one may have arrived.
 */
export function sendWishVideo(eventId: string, d: { name: string; message?: string; video: Blob; /** Public may go up on the event screen once the host says yes; private is for the host alone and can never be approved. */ visibility: 'public' | 'private'; fingerprint: string; via?: 'invite'; onShare?: (share: number) => void }): Promise<void> {
  const form = new FormData();
  form.append('name', d.name);
  form.append('video', new File([d.video], videoFileName(d.video.type), { type: d.video.type || 'video/webm' }));
  form.append('deviceFingerprint', d.fingerprint);
  form.append('visibility', d.visibility);
  if (d.via) form.append('via', d.via);
  if (d.message) form.append('message', d.message);
  // The studio hands a video over only once the agreement after Send is given; the backend stores the time and the wording.
  form.append('consent', 'true');
  return new Promise((ok, no) => {
    const x = new XMLHttpRequest();
    x.open('POST', `${apiBase()}/api/remote/public/events/${encodeURIComponent(eventId)}/wishes/video`);
    x.upload.onprogress = (e) => { if (e.lengthComputable) d.onShare?.(Math.min(.99, e.loaded / e.total)); };
    x.onload = () => { let b: { action?: number; message?: string } = {}; try { b = JSON.parse(x.responseText); } catch { /* not ours */ } if (x.status < 400 && b.action === 1) { d.onShare?.(1); ok(); } else no(new Error(b.message || '')); };
    x.onerror = x.onabort = x.ontimeout = () => no(new Error('offline'));
    x.send(form);
  });
}
