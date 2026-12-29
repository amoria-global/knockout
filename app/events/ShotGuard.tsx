'use client';
import { useEffect, useState } from 'react';
import { watchShots } from '@/lib/live/shotGuard';
import Icon from '../explore/Icon';
import { useRoomCopy } from './roomCopy';

/** Stands on the picture of a live show and takes it away while somebody makes a screenshot. The sound goes on. */
export default function ShotGuard() {
  const c = useRoomCopy(), [dark, setDark] = useState(false);
  useEffect(() => {
    const page = document.documentElement;
    // Written straight to the page: the next frame is already dark, without waiting for React.
    const stop = watchShots(() => { page.setAttribute('data-shot', ''); setDark(true); }, () => { page.removeAttribute('data-shot'); setDark(false); }, () => document.getElementById('main-video-player'));
    return () => { stop(); page.removeAttribute('data-shot'); };
  }, []);
  return dark ? <div className="rm-shot" role="status"><Icon name="close" size={30} /><b>{c.shot[0]}</b><span>{c.shot[1]}</span></div> : null;
}
