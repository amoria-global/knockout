'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FullScreenError } from './FullScreenError';
import { makeSupportCode, type Presentation } from '@/lib/errorSystem/presentError';
import { reportPageCrash } from '@/lib/errorSystem/report';
import { isLostPiece, loadAgain, mayLoadAgain, page } from '@/lib/errorSystem/lostPiece';

/**
 * What a visitor sees when a whole page crashed: the shared full-screen error, with "Try again" and "Go to Home" and a
 * short support code to read out. The same code goes to Sentry with the crash (level fatal), so support can find it.
 * Used by the route boundary (`app/error.tsx`), the root boundary (`app/global-error.tsx`) and the layout's
 * `ErrorBoundary`.
 *
 * A page that only misses a file the connection dropped is loaded once more by itself, without a word and without a
 * report. If that does not help, the screen comes and the report goes out like for any other crash.
 */
export function crashPresentation(supportCode: string): Presentation {
  return {
    kind: 'fullscreen',
    tone: 'danger',
    title: 'Something went wrong on this page',
    message: 'We have been told about it. Try again, or go back to Home.',
    actions: [
      { id: 'retry', label: 'Try again' },
      { id: 'home', label: 'Go to Home' },
    ],
    supportCode,
  };
}

/** What a boundary hands over can be any thrown value; only an Error has a message and, from the server, a digest. */
function digestOf(error: unknown): string | undefined {
  const d = (error as { digest?: unknown } | null | undefined)?.digest;
  return typeof d === 'string' ? d : undefined;
}

export function PageCrash({ error, retry }: { error: unknown; retry: () => void }) {
  const supportCode = useMemo(() => makeSupportCode(), []);
  const sent = useRef(false);
  const lost = isLostPiece(error);
  const [again] = useState(() => lost && mayLoadAgain());

  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    if (again) { loadAgain(); return; }
    reportPageCrash(error, supportCode, digestOf(error));
  }, [again, error, supportCode]);

  if (again) return null;
  return (
    <FullScreenError
      presentation={crashPresentation(supportCode)}
      onAction={(id) => {
        if (id === 'retry') (lost ? page.reload : retry)();
        else if (typeof window !== 'undefined') window.location.assign('/');
      }}
    />
  );
}
