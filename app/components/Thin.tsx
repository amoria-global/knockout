'use client';
import { useState, type ImgHTMLAttributes } from 'react';
import { thin } from '@/lib/media/thin';

/** A picture our server draws, in its light form. When the light one cannot be made in time (a card that was never drawn takes a moment), the original comes. */
export default function Thin({ src, w, ...rest }: Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & { src: string; w: 256 | 384 | 640 | 828 | 1080 }) {
  const [heavy, setHeavy] = useState<string | null>(null);
  return <img alt="" decoding="async" {...rest} src={heavy === src ? src : thin(src, w)} onError={() => setHeavy(src)} />;
}
