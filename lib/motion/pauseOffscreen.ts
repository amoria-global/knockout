/**
 * Endless decorations only cost something while they run, and most of a long page is off screen. Every section within {@code root}
 * that is out of view gets data-offscreen, and globals.css holds its animations still until it comes near again.
 */
export function pauseOffscreen(root: ParentNode, selector = 'section'): () => void {
  if (typeof IntersectionObserver === 'undefined') return () => {};
  const parts = [...root.querySelectorAll<HTMLElement>(selector)];
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) e.target.toggleAttribute('data-offscreen', !e.isIntersecting);
  }, { rootMargin: '150px 0px' });
  parts.forEach((p) => seen.observe(p));
  return () => {
    seen.disconnect();
    parts.forEach((p) => p.removeAttribute('data-offscreen'));
  };
}
