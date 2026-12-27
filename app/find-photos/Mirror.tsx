'use client';
import { useEffect, useState, type CSSProperties, type DragEvent } from 'react';
import { useCalm } from '../landing/hooks';
import type { FindCopy } from './copy';
import type { Find } from './usePhotos';

/** Three guests who look into the mirror until you do, with the middle of their face, 0 to 1 of the picture. */
const GUESTS: { src: string; x: number; y: number }[] = [
  { src: '/landing/ev-birthday.webp', x: 0.55, y: 0.43 },
  { src: '/landing/ev-choir.webp', x: 0.47, y: 0.18 },
  { src: '/landing/ev-graduation.webp', x: 0.66, y: 0.36 },
];
const STAY = 3600;

export type Look = 'idle' | 'camera' | 'ready' | 'scan';
export const lookOf = (f: Pick<Find, 'isScanning' | 'isCameraActive' | 'uploadedPreview'>): Look => (f.isScanning ? 'scan' : f.isCameraActive ? 'camera' : f.uploadedPreview ? 'ready' : 'idle');

/**
 * The mirror: the camera, the chosen photo and the search all happen in this one frame, on the page itself or in a window over an album.
 * The brackets are the camera's focus, the same mark the home page uses. What it does is in usePhotos.ts.
 */
export default function Mirror({ f, c }: { f: Find; c: FindCopy }) {
  const calm = useCalm();
  const [guest, setGuest] = useState(0);
  const [over, setOver] = useState(false);
  const look = lookOf(f);

  useEffect(() => {
    if (look !== 'idle' || calm) return;
    const t = window.setInterval(() => { if (!document.hidden) setGuest((g) => (g + 1) % GUESTS.length); }, STAY);
    return () => window.clearInterval(t);
  }, [look, calm]);

  const drag = (on: boolean) => (e: DragEvent) => { if (look === 'scan') return; e.preventDefault(); setOver(on); };
  const drop = (e: DragEvent) => { if (look === 'scan') return; e.preventDefault(); setOver(false); void f.takeFile(e.dataTransfer.files?.[0]); };
  const g = GUESTS[guest];
  const said = f.scanError === 'NO_FACE' ? c.mirror.noFace : f.scanError || (f.cameraRefused ? c.mirror.refused : '');

  return (
    <div className="mi">
      <div className="mi-glass" data-look={look} data-over={over || undefined} role="group" aria-label={c.mirror.label} onDragEnter={drag(true)} onDragOver={drag(true)} onDragLeave={drag(false)} onDrop={drop}
        style={{ '--x': look === 'idle' ? g.x : 0.5, '--y': look === 'idle' ? g.y : 0.44 } as CSSProperties}>
        {look === 'idle' && GUESTS.map((x, i) => <img key={x.src} className="mi-guest" data-on={i === guest || undefined} src={x.src} alt="" width={576} height={720} fetchPriority={i === 0 ? 'high' : undefined} loading={i === 0 ? undefined : 'lazy'} draggable={false} />)}
        {look === 'camera' && <video ref={f.videoRef} autoPlay playsInline muted />}
        {(look === 'ready' || look === 'scan') && <img className="mi-you" src={f.uploadedPreview ?? undefined} alt="" draggable={false} />}
        <span className="mi-focus" aria-hidden="true"><i /><i /><i /><i /></span>
        {look === 'scan' && <span className="mi-beam" aria-hidden="true" />}
        {over && <p className="mi-say">{c.gate.drop}</p>}
        {look === 'camera' && <p className="mi-say">{c.mirror.center}</p>}
        {look === 'scan' && <p className="mi-say" role="status"><b>{c.mirror.looking}</b>{c.mirror.lookingLine}</p>}
      </div>

      <canvas ref={f.canvasRef} hidden />
      <input ref={f.fileInputRef} type="file" accept="image/*" onChange={f.handleFileSelect} hidden />

      {said && look !== 'scan' && <p className="wrong" role="alert">{said}</p>}
      <div className="mi-acts" data-look={look}>
        {look === 'idle' && (
          <>
            <button type="button" className="ln-btn ln-btn-pink" onClick={() => void f.startCamera()}>{c.gate.selfie}</button>
            <button type="button" className="ln-btn ln-btn-line" onClick={() => f.fileInputRef.current?.click()}>{c.gate.upload}</button>
          </>
        )}
        {look === 'camera' && (
          <>
            <button type="button" className="mi-shot" onClick={f.capturePhoto} aria-label={c.mirror.capture}><i /></button>
            <button type="button" className="ln-text" onClick={f.stopCamera}>{c.mirror.cancel}</button>
          </>
        )}
        {look === 'ready' && f.scanError === 'NO_FACE' && (
          <>
            <button type="button" className="ln-btn ln-btn-pink" onClick={() => { f.clearSelfie(); void f.startCamera(); }}>{c.gate.selfie}</button>
            <button type="button" className="ln-btn ln-btn-line" onClick={() => f.fileInputRef.current?.click()}>{c.gate.upload}</button>
          </>
        )}
        {look === 'ready' && f.scanError !== 'NO_FACE' && (
          <>
            <button type="button" className="ln-btn ln-btn-pink" onClick={() => void f.handleStartScan()}>{c.mirror.find}</button>
            <button type="button" className="ln-btn ln-btn-line" onClick={f.clearSelfie}>{c.mirror.again}</button>
          </>
        )}
      </div>
    </div>
  );
}
