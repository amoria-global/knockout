'use client';
import { useEffect } from 'react';

/**
 * A font sheet from outside, asked for after the page is on screen. An @import in a style tag does the opposite: nothing at all is
 * painted until the other site has answered, which on a slow phone kept Find My Photos blank for half a minute.
 */
export default function LateFont({ href }: { href: string }) {
  useEffect(() => {
    if (document.querySelector(`link[href="${href}"]`)) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    document.head.appendChild(link);
  }, [href]);
  return null;
}
export const BODONI = 'https://fonts.googleapis.com/css2?family=Libre+Bodoni:ital,wght@0,500;0,600;0,700;1,500&display=swap';
