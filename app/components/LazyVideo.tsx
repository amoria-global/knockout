'use client';

import { useEffect, useRef, useState } from 'react';

type Props = Omit<React.VideoHTMLAttributes<HTMLVideoElement>, 'src' | 'autoPlay' | 'preload' | 'poster'> & { src: string; poster: string };

/**
 * A silent decorative loop. The picture shows first; the file is only fetched when the video is about to be seen, and it plays only
 * while it is on screen. People who asked for less data or less motion keep the picture.
 */
export default function LazyVideo({ src, poster, ...rest }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const visible = useRef(false);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saving || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const loader = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); loader.disconnect(); } }, { rootMargin: '300px' });
    const player = new IntersectionObserver(([e]) => {
      visible.current = e.isIntersecting;
      if (visible.current) void video.play().catch(() => { /* not loaded yet: onCanPlay starts it */ });
      else video.pause();
    });
    loader.observe(video);
    player.observe(video);
    return () => { loader.disconnect(); player.disconnect(); };
  }, []);

  return (
    <video
      ref={ref} poster={poster} preload="none" src={near ? src : undefined} loop muted playsInline
      onCanPlay={(e) => { if (visible.current) void e.currentTarget.play().catch(() => { /* the picture stays */ }); }}
      {...rest}
    />
  );
}
