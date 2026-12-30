'use client';

import { useEffect, useRef, useState } from 'react';
import { filmFor, line, onStall, stumbled, type Line } from '@/lib/media/line';
import './drift.css';

type Props = Omit<React.VideoHTMLAttributes<HTMLVideoElement>, 'src' | 'autoPlay' | 'preload' | 'poster'> & { src: string; poster: string };

/**
 * A silent decorative loop. The picture shows first; the file is only fetched when the video is about to be seen, and it plays only
 * while it is on screen. How much is fetched depends on the line (lib/media/line): a weak one gets a small film that starts once it can run
 * to its end, the weakest gets the picture, moving slowly by itself. A film that stops for want of data steps down instead of jerking on.
 * People who asked for less motion keep the still picture.
 */
export default function LazyVideo({ src, poster, ...rest }: Props) {
  const ref = useRef<HTMLVideoElement>(null), visible = useRef(false);
  const [near, setNear] = useState<Line | null>(null), [runs, setRuns] = useState(false), film = near ? filmFor(src, near) : null;

  useEffect(() => {
    const video = ref.current;
    if (!video || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const loader = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(line()); loader.disconnect(); } }, { rootMargin: '300px' });
    const player = new IntersectionObserver(([e]) => {
      visible.current = e.isIntersecting;
      if (visible.current) void video.play().catch(() => { /* not loaded yet: onCanPlay starts it */ });
      else video.pause();
    });
    loader.observe(video);
    player.observe(video);
    const calm = onStall(video, () => { stumbled(); setRuns(false); setNear(line()); });
    return () => { loader.disconnect(); player.disconnect(); calm(); };
  }, []);

  const start = (v: HTMLVideoElement) => { if (visible.current) void v.play().catch(() => { /* the picture stays */ }); };
  return (
    <video
      ref={ref} poster={poster} preload={near === 'slow' && film ? 'auto' : 'none'} src={film ?? undefined} loop muted playsInline data-drift={(near && !runs) || undefined}
      onCanPlay={(e) => { if (near !== 'slow') start(e.currentTarget); }} onCanPlayThrough={(e) => start(e.currentTarget)} onPlaying={() => setRuns(true)}
      {...rest}
    />
  );
}
