'use client';
import { useEffect, useState } from 'react';
import { themeNow } from '@/lib/theme/theme';

/** The pages around these windows may be light or dark; a few fields we did not draw ask which. */
export function useNight(): boolean {
  const [night, setNight] = useState(false);
  useEffect(() => { setNight(themeNow() === 'dark'); }, []);
  return night;
}
