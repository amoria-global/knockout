import { useEffect, useRef, useState } from 'react';

/** True once the element has come within this distance of the screen, and from then on. For things too heavy to fetch before that. */
export function useNear<T extends HTMLElement>(margin = '1200px') {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    const io = new IntersectionObserver((all) => { if (all.some((e) => e.isIntersecting)) setNear(true); }, { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [near, margin]);
  return [ref, near] as const;
}
