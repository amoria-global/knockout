'use client';
import { useEffect, useRef, useState } from 'react';
import { line, onStall, stumbled } from '@/lib/media/line';
import '../components/drift.css';

/**
 * A silent looping film. Two films on screen together halved the frames of the whole page on a common Intel chip, so each new picture is
 * copied to a canvas lying over the film and the page only has to move ordinary pictures. Where that is not possible the film shows itself.
 * On a line that is too weak for a film the picture stays and moves slowly by itself (lib/media/line).
 */
export default function Film({ src, poster }: { src?: string; poster: string }) {
  const video = useRef<HTMLVideoElement>(null), canvas = useRef<HTMLCanvasElement>(null), [still, setStill] = useState(false);
  useEffect(() => { if (src && line() === 'saving') setStill(true); const v = video.current; return v ? onStall(v, () => { stumbled(); if (line() !== 'saving') stumbled(); if (canvas.current) canvas.current.hidden = true; v.style.opacity = ''; setStill(true); }) : undefined; }, [src]);
  useEffect(() => {
    const v = video.current, cv = canvas.current, g = cv?.getContext('2d', { alpha: false });
    if (!v || !cv || !g || !('requestVideoFrameCallback' in v)) return;
    let id = 0;
    const copy = () => {
      if (cv.width !== v.videoWidth) { cv.width = v.videoWidth; cv.height = v.videoHeight; }
      g.drawImage(v, 0, 0);
      if (cv.hidden) { cv.hidden = false; v.style.opacity = '0'; } // a covered film would still be drawn
      id = v.requestVideoFrameCallback(copy);
    };
    id = v.requestVideoFrameCallback(copy);
    return () => v.cancelVideoFrameCallback(id);
  }, []);
  return (
    <>
      <video ref={video} className="ln-film" src={still ? undefined : src} data-drift={still || undefined} poster={poster} muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1} />
      <canvas ref={canvas} className="ln-film" hidden aria-hidden="true" />
    </>
  );
}
