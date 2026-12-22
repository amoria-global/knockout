/**
 * Text people type (names, titles, descriptions) becoming part of a page. Both helpers make sure it stays text.
 */

const JSON_UNSAFE: Record<string, string> = { '<': '\\u003c', '>': '\\u003e', '&': '\\u0026', '\u2028': '\\u2028', '\u2029': '\\u2029' };

/** JSON for inside a <script> tag. JSON.stringify alone lets a title close the tag and start its own. The data reads the same. */
export function scriptJson(data: unknown): string {
  return JSON.stringify(data).replace(/[<>&\u2028\u2029]/g, (c) => JSON_UNSAFE[c]);
}

const HTML_UNSAFE: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Text for inside hand-built HTML, in an element or a quoted attribute. */
export function escapeHtml(text: unknown): string {
  return String(text ?? '').replace(/[&<>"']/g, (c) => HTML_UNSAFE[c]);
}

/** A picture address for a quoted src, or the fallback when it is not a plain web or same-site address. */
export function safeImageUrl(url: unknown, fallback: string): string {
  const value = String(url ?? '').trim();
  return escapeHtml(/^(https?:\/\/|\/(?!\/))/i.test(value) ? value : fallback);
}
