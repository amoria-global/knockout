"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import ClipVideo from "./ClipVideo";
import { clockPair, previewShare } from "./clipPlayback";
import { clock, type ExploreItem, type UnlockedItem } from "./exploreApi";

type T = ReturnType<typeof useTranslations>;

/**
 * The clip viewer's player. Before purchase it plays only the server-made 10 second watermarked preview (the file is
 * that long, so nothing here is what stops it) and shows the locked rest of the clip on the timeline; when the preview
 * ends it shows the Buy / Add to cart / Unlock card. With `owned` it plays the signed full clip, no watermark.
 */
export default function ClipPlayer({ item, title, t, owned, buyLabel, inCart, showBuy, onBuy, onCart, onUnlock }: {
  item: ExploreItem; title: string; t: T; owned?: UnlockedItem | null; buyLabel: string; inCart: boolean; showBuy: boolean;
  onBuy: () => void; onCart: () => void; onUnlock: () => void;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [now, setNow] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [ended, setEnded] = useState(false);
  const [run, setRun] = useState(0);
  const preview = Math.max(1, item.previewSeconds || item.previewClipSeconds || 10);
  const full = owned ? (owned.fullDurationSeconds || item.fullDurationSeconds || item.durationSeconds || preview) : (item.fullDurationSeconds || item.durationSeconds || preview);
  const length = owned ? full : preview;
  const src = owned?.playUrl || item.previewVideoUrl || null;
  const share = owned ? 1 : previewShare(preview, full);

  useEffect(() => { setNow(0); setEnded(false); setRun(r => r + 1); }, [item.id, owned?.id]);

  const toggle = () => {
    const v = ref.current; if (!v) return;
    if (v.paused) void v.play().catch(() => { /* blocked */ }); else v.pause();
  };
  const seek = (value: number) => {
    const v = ref.current; if (!v) return;
    v.currentTime = Math.min(Math.max(0, value), length);
    setNow(v.currentTime);
    // Dragging to the end of the preview is the end of the preview.
    if (!owned && value >= preview - 0.05) { v.pause(); setEnded(true); }
  };
  const replay = () => { setEnded(false); const v = ref.current; if (v) { v.currentTime = 0; void v.play().catch(() => { /* blocked */ }); } };
  const onTime = (s: number) => {
    // The preview file ends by itself; this only keeps the clock honest if a player ever runs a hair past it.
    if (!owned && s >= preview - 0.05) { ref.current?.pause(); setNow(preview); setEnded(true); return; }
    setNow(s);
  };

  return (
    <div className="xp-clip">
      <div className="xp-clipstage" data-ended={ended ? "1" : "0"}>
        <ClipVideo key={`${item.id}:${owned?.id || "p"}:${run}`} ref={ref} src={src} poster={item.previewUrl} muted={muted} autoPlay label={title}
          onTime={onTime} onEnded={() => setEnded(true)} onPlayState={setPlaying} />
        <span className="xp-pill">{owned ? t("fullClipYours") : t("previewFirst", { s: preview, full: clock(full) })}</span>
        {!owned && !ended && <span className="xp-wmark" aria-hidden>CONNEKYT PREVIEW</span>}
        {ended && !owned && (
          <div className="xp-endcard xp-endclip" role="status">
            <i className="bi bi-lock" aria-hidden />
            <h3>{t("previewEnded")}</h3>
            <p>{t("watchedOf", { a: clock(preview), b: clock(full) })}</p>
            {showBuy && <button className="xp-btn xp-primary" onClick={onBuy}>{buyLabel}</button>}
            {showBuy && <button className="xp-btn" onClick={onCart}><i className={`bi ${inCart ? "bi-bag-check" : "bi-bag-plus"}`} aria-hidden /> {inCart ? t("removeFromCart") : t("addToCart")}</button>}
            <div className="xp-or"><span>{t("alreadyBoughtQ")}</span></div>
            <button className="xp-btn" onClick={onUnlock}><i className="bi bi-key" aria-hidden /> {t("unlockFull")}</button>
            <button className="xp-link" onClick={replay}><i className="bi bi-arrow-repeat" aria-hidden /> {t("replayPreview")}</button>
          </div>
        )}
      </div>
      <div className="xp-ctl">
        <button className="xp-round" onClick={toggle} aria-label={playing ? t("pause") : t("play")}><i className={`bi ${playing ? "bi-pause-fill" : "bi-play-fill"}`} aria-hidden /></button>
        <div className="xp-tl" style={{ ["--share" as string]: `${share * 100}%` }}>
          <div className="xp-tlbar" aria-hidden>
            <i className="xp-tlplayed" style={{ width: `${Math.min(100, (now / length) * 100 * (owned ? 1 : share))}%` }} />
            {!owned && share < 1 && <i className="xp-tllocked" />}
          </div>
          <input type="range" min={0} max={length} step={0.1} value={Math.min(now, length)} aria-label={t("seek")}
            aria-valuetext={owned ? clockPair(now, full) : clockPair(now, preview)} onChange={e => seek(Number(e.target.value))} />
          {!owned && share < 1 && <span className="xp-lockmark" aria-hidden><i className="bi bi-lock-fill" /> {clock(preview)}</span>}
        </div>
        <button className="xp-round" onClick={() => setMuted(m => !m)} aria-pressed={!muted} aria-label={muted ? t("unmute") : t("mute")}><i className={`bi ${muted ? "bi-volume-mute" : "bi-volume-up"}`} aria-hidden /></button>
      </div>
      <p className="xp-meta xp-cliptxt">
        {owned ? clockPair(now, full) : `${clockPair(now, preview)} ${t("previewWord")}`}
        {!owned && <> · {t("unlocksAfterPurchase", { full: clock(full) })}</>}
      </p>
    </div>
  );
}
