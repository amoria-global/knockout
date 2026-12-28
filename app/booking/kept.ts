/**
 * What somebody has filled in for one photographer, kept in this tab until it is closed or the booking is made: closing the window by
 * accident, or going back to look at the photographs once more, must not cost them their work. Nothing leaves the browser.
 */
export interface Kept { date: string; packageId: string; photos: number; videos: number; title: string; kind: string; start: string; end: string; place: string; venue: string; guests: number | ''; words: string; /** Whether guests may send wishes; null while nobody has answered. */ wishes?: boolean | null; plan: 'full' | 'half' | 'seventy' }
const key = (id: string) => `ck-booking:${id}`;

export function keep(id: string, k: Kept) { try { sessionStorage.setItem(key(id), JSON.stringify(k)); } catch { /* private mode: it is only a comfort */ } }
export function forget(id: string) { try { sessionStorage.removeItem(key(id)); } catch { /* the same */ } }
/** What was kept, unless the day has passed meanwhile. */
export function kept(id: string, today = new Date().toISOString().slice(0, 10)): Kept | null {
  try {
    const k = JSON.parse(sessionStorage.getItem(key(id)) ?? 'null') as Kept | null;
    if (!k || typeof k !== 'object' || (!k.date && !k.packageId && !k.title)) return null;
    return k.date && k.date < today ? { ...k, date: '' } : k;
  } catch { return null; }
}
