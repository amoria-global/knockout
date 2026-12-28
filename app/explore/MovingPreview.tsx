"use client";

import { useEffect, useId, useRef, useState } from "react";
import ClipVideo from "./ClipVideo";
import Icon from "./Icon";
import { canAutoplay, clockPair, slots } from "./clipPlayback";
import type { ExploreItem } from "./exploreApi";

/**
 * The moving thumbnail of a clip card: the watermarked preview, muted and looped, laid over the poster. It asks for a
 * play slot (two at most on the page) and only requests video once it is wanted: `active` (hover or focus), or in view
 * when `whenVisible` (the highlights rail). With reduced motion, Save-Data or a slow link it renders nothing, so the
 * poster stays and no video request is made.
 */
export default function MovingPreview({ item, label, active = false, whenVisible = false, host }: {
  item: ExploreItem; label: string; active?: boolean; whenVisible?: boolean; host: React.RefObject<HTMLElement | null>;
}) {
  const [visible, setVisible] = useState(false);
  const [near, setNear] = useState(false);
  const [granted, setGranted] = useState(false);
  const [now, setNow] = useState(0);
  const allowed = useRef(false);
  // One slot per card instance: the same clip can be in the rail and in the gallery at once.
  const slotId = useId();
  const seconds = item.previewSeconds || item.previewClipSeconds || 10;
  const src = item.previewVideoUrl || null;

  useEffect(() => { allowed.current = canAutoplay(); }, []);
  useEffect(() => {
    const el = host.current;
    if (!el || !src || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(es => {
      const e = es[es.length - 1];
      setNear(e.isIntersecting);
      setVisible(e.isIntersecting && e.intersectionRatio >= 0.6);
    }, { threshold: [0, 0.6], rootMargin: "200px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [host, src]);

  const wanted = near && allowed.current && !!src && (active || (whenVisible && visible));
  useEffect(() => {
    if (!wanted) { slots.release(slotId); setGranted(false); return; }
    setGranted(slots.take(slotId));
    const off = slots.onFree(() => setGranted(slots.take(slotId)));
    return () => { off(); slots.release(slotId); };
  }, [wanted, slotId]);

  if (!granted || !src) return null;
  return (
    <>
      <ClipVideo src={src} poster={item.thumbnailUrl} muted loop autoPlay label={label} onTime={setNow} />
      <span className="xp-eq" aria-hidden><Icon name="sound" size={16} /> {clockPair(Math.min(now, seconds), seconds)}</span>
      <i className="xp-prog" style={{ width: `${Math.min(100, (now / seconds) * 100)}%` }} aria-hidden />
    </>
  );
}

/** Positions the moving preview over a card's media box and owns the element the visibility check watches. */
export function ClipTilePreview(props: { item: ExploreItem; label: string; active?: boolean; whenVisible?: boolean }) {
  const host = useRef<HTMLDivElement | null>(null);
  return <div className="xp-mv" ref={host}><MovingPreview {...props} host={host} /></div>;
}
