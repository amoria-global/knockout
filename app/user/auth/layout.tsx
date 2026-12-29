import type { ReactNode } from 'react';
import { preload } from 'react-dom';

/**
 * These pages are drawn in the browser, so the server's first answer has none of their words. It asks for the pen at once, or a first visit
 * waits for the handwriting. The pictures of the login wall are asked for in login/page.tsx.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  preload('/fonts/alex-brush-400.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  return children;
}
