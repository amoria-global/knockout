/** Our hours, in Kigali (UTC+2, no summer time): every day of the week, 9:00 to 19:00. */
export const OPEN = 9, CLOSE = 19, AHEAD = 2;
export interface Desk { /** The time in Kigali, 14:05. */ time: string; open: boolean; /** When we are back, once the desk is closed. */ back: 'today' | 'tomorrow'; /** Our hours on the visitor's own clock, or null when it is the same. */ yours: [string, string] | null }
const two = (n: number) => String(n).padStart(2, '0');

export function desk(now: Date, /** Minutes the visitor is ahead of UTC. */ zone = -now.getTimezoneOffset()): Desk {
  const k = new Date(now.getTime() + AHEAD * 3600000), h = k.getUTCHours();
  const shift = zone - AHEAD * 60, at = (x: number) => { const m = (((x * 60 + shift) % 1440) + 1440) % 1440; return `${Math.floor(m / 60)}:${two(m % 60)}`; };
  return {
    time: `${two(h)}:${two(k.getUTCMinutes())}`, open: h >= OPEN && h < CLOSE,
    back: h < OPEN ? 'today' : 'tomorrow',
    yours: shift ? [at(OPEN), at(CLOSE)] : null,
  };
}
