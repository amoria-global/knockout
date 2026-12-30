/**
 * Video wishes: the file name and recorder format. The server serves a file with the type its extension says, so a
 * recording must be named for what is inside it: Safari records MP4, Chrome records WebM, and naming both ".webm"
 * made the MP4 one play wrongly. MP4 (H.264) is preferred because every phone and browser plays it.
 */
export function videoExtension(type: string | undefined): string {
  const t = (type || '').toLowerCase().split(';')[0].trim();
  if (t === 'video/mp4' || t === 'video/x-m4v') return 'mp4';
  if (t === 'video/quicktime') return 'mov';
  if (t === 'video/ogg') return 'ogv';
  return 'webm';
}

export const videoFileName = (type: string | undefined, now: number = Date.now()) => `wish-${now}.${videoExtension(type)}`;

const RECORDER_TYPES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=h264,aac', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];

/** The best format this browser can record, MP4 first; undefined lets the browser choose. */
export function recorderMimeType(isSupported: (t: string) => boolean): string | undefined {
  return RECORDER_TYPES.find((t) => isSupported(t));
}

const letters = (b: ArrayBuffer) => new TextDecoder('latin1').decode(b);
/**
 * Whether a recording has a picture and not only sound. A browser whose video writer did not start in time says nothing: it hands over
 * a good file with the voice alone (seen on production on 2026-12-30). A file this cannot make sense of is trusted.
 */
export async function hasPicture(b: Blob): Promise<boolean> {
  const head = letters(await b.slice(0, 65_536).arrayBuffer());
  if (head.startsWith('\x1aE\xdf\xa3')) return head.includes('V_');
  if (head.slice(4, 8) !== 'ftyp') return b.size > 0;
  const all = head + (b.size > 65_536 ? letters(await b.slice(Math.max(65_536, b.size - 262_144)).arrayBuffer()) : '');
  return !all.includes('moov') || all.includes('vide');
}
