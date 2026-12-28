/** A photographer somebody kept, with what it takes to show the card again. The directory and the photographer's own page share the list. */
export interface Kept { id: string; name: string; face: string | null; city: string; kinds: string[]; href: string }
const KEPT = 'connekyt:photographers:saved:v1';
export function readKept(): Kept[] { try { const v = JSON.parse(localStorage.getItem(KEPT) || '[]'); return Array.isArray(v) ? v.filter((x) => x?.id) : []; } catch { return []; /* private mode */ } }
export function writeKept(list: Kept[]) { try { localStorage.setItem(KEPT, JSON.stringify(list.slice(0, 100))); } catch { /* private mode: kept for this visit */ } }
