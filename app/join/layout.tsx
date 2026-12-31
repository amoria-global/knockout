import type { Metadata } from 'next';
import type { ReactNode } from 'react';

/** Only a step on the way to signing up. */
export const metadata: Metadata = { title: 'Join', robots: { index: false, follow: true } };
export default function Layout({ children }: { children: ReactNode }) { return children; }
