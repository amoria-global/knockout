/**
 * What somebody began to write on another page goes along to the contact form. It stays in this tab, is used once, and never stands in an address.
 */
const KEY = 'ck-contact-note';
export interface Note { subject: string; message: string }
export function keepNote(n: Note) { try { sessionStorage.setItem(KEY, JSON.stringify(n)); } catch { /* the form is simply empty then */ } }
export function takeNote(): Note | null {
  try {
    const raw = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY);
    const n = raw ? (JSON.parse(raw) as Partial<Note>) : null;
    return n && typeof n.subject === 'string' && typeof n.message === 'string' ? { subject: n.subject.slice(0, 150), message: n.message.slice(0, 1000) } : null;
  } catch { return null; }
}
