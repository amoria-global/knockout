"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

/**
 * A <video> fed by a Cloudflare Stream HLS link. Safari plays HLS itself; elsewhere hls.js is loaded on demand, so a
 * page with no moving clip never downloads it. `src` empty means nothing is requested at all.
 */
const ClipVideo = forwardRef<HTMLVideoElement, {
  src: string | null; poster?: string | null; muted?: boolean; loop?: boolean; autoPlay?: boolean; controls?: boolean;
  onTime?: (t: number) => void; onEnded?: () => void; onPlayState?: (playing: boolean) => void; label: string;
}>(function ClipVideo({ src, poster, muted = true, loop = false, autoPlay = false, controls = false, onTime, onEnded, onPlayState, label }, ref) {
  const inner = useRef<HTMLVideoElement | null>(null);
  useImperativeHandle(ref, () => inner.current as HTMLVideoElement, []);
  useEffect(() => {
    const el = inner.current;
    if (!el || !src) return;
    let hls: { destroy: () => void } | null = null;
    let dead = false;
    if (el.canPlayType("application/vnd.apple.mpegurl")) {
      el.src = src;
      if (autoPlay) void el.play().catch(() => { /* blocked until a tap */ });
    } else {
      void import("hls.js").then(({ default: Hls }) => {
        if (dead || !Hls.isSupported()) return;
        const h = new Hls({ enableWorker: false, maxBufferLength: 12 });
        hls = h;
        h.loadSource(src);
        h.attachMedia(el);
        if (autoPlay) h.on(Hls.Events.MANIFEST_PARSED, () => { void el.play().catch(() => { /* blocked until a tap */ }); });
      });
    }
    return () => { dead = true; hls?.destroy(); el.removeAttribute("src"); el.load(); };
  }, [src, autoPlay]);

  return (
    <video ref={inner} poster={poster || undefined} muted={muted} loop={loop} playsInline controls={controls} preload="none" aria-label={label}
      onTimeUpdate={e => onTime?.(e.currentTarget.currentTime)} onEnded={() => onEnded?.()}
      onPlay={() => onPlayState?.(true)} onPause={() => onPlayState?.(false)} />
  );
});

export default ClipVideo;
