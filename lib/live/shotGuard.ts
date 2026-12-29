/**
 * Screenshots of a live show. A browser gives a page no way to forbid them, and this file does not pretend otherwise: what it can do is see
 * the keys that begin one, and take the picture away before the screenshot is made. On a computer these keys are held down one after the
 * other, so there is time. A phone's buttons, a capture card or a camera in front of the screen are never told to a page.
 * The Connekyt app does block them, in the phone itself. The TV app carries the same file (src/tv/shotGuard.ts).
 */
type Key = Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'shiftKey'>;

/** Win+Shift+S, Cmd+Shift+3/4/5/6, Print Screen, the captures of Firefox and Edge, and printing the page. */
export function isShot(e: Key): boolean {
  const k = (e.key ?? '').toLowerCase(), command = e.ctrlKey || e.metaKey;
  if (k === 'printscreen' || k === 'snapshot') return true;
  // Already at the second key: the system keeps the third one for itself and never tells the page.
  if ((e.metaKey || k === 'meta' || k === 'os') && (e.shiftKey || k === 'shift')) return true;
  return command && (k === 'p' || (e.shiftKey && k === 's'));
}

/** How long the picture stays away after the last of these keys. */
export const REST = 1600;

/**
 * Calls {@code hide} the moment such a key goes down and {@code show} when it is over: the keys are quiet and the window has the focus again
 * (a capture tool takes it, sometimes for minutes). Somebody who only looks at another window keeps the show: that is not a screenshot.
 */
export function watchShots(hide: () => void, show: () => void, area: () => HTMLElement | null): () => void {
  let t: ReturnType<typeof setTimeout> | undefined, dark = false;
  const end = () => { if (!dark) return; if (!document.hasFocus()) return; dark = false; show(); };
  const later = () => { clearTimeout(t); t = setTimeout(end, REST); };
  const down = (e: KeyboardEvent) => {
    if (!isShot(e)) return;
    if (!dark) { dark = true; hide(); }
    if ((e.ctrlKey || e.metaKey) && /^[ps]$/i.test(e.key)) e.preventDefault();
    if (document.pictureInPictureElement) void document.exitPictureInPicture().catch(() => {});
    later();
  };
  // Print Screen is often told only when it is let go, with the picture already on the clipboard: it is taken off again.
  const up = (e: KeyboardEvent) => { if (/^(printscreen|snapshot)$/i.test(e.key ?? '')) { down(e); void navigator.clipboard?.writeText(' ').catch(() => {}); } };
  const menu = (e: MouseEvent) => { if (area()?.contains(e.target as Node)) e.preventDefault(); }; // "Copy video frame"
  window.addEventListener('keydown', down, true); window.addEventListener('keyup', up, true); window.addEventListener('focus', later); document.addEventListener('contextmenu', menu);
  return () => { clearTimeout(t); if (dark) show(); window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true); window.removeEventListener('focus', later); document.removeEventListener('contextmenu', menu); };
}
