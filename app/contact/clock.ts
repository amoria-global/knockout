/** Our hours, in Kigali (UTC+2, no summer time): Monday to Friday, 9:00 to 18:00. */
export const OPEN = 9, CLOSE = 18, AHEAD = 2;
export interface Desk { /** The time in Kigali, 14:05. */ time: string; open: boolean; /** When we are back: 0 today, 1 tomorrow, else the day of the week (1 is Monday). */ back: 'today' | 'tomorrow' | 'monday'; /** Our hours on the visitor's own clock, or null when it is the same. */ yours: [string, string] | null }
const two = (n: number) => String(n).padStart(2, '0');

export function desk(now: Date, /** Minutes the visitor is ahead of UTC. */ zone = -now.getTimezoneOffset()): Desk {
  const k = new Date(now.getTime() + AHEAD * 3600000), d = k.getUTCDay(), h = k.getUTCHours(), work = d > 0 && d < 6;
  const shift = zone - AHEAD * 60, at = (x: number) => { const m = (((x * 60 + shift) % 1440) + 1440) % 1440; return `${Math.floor(m / 60)}:${two(m % 60)}`; };
  return {
    time: `${two(h)}:${two(k.getUTCMinutes())}`, open: work && h >= OPEN && h < CLOSE,
    back: work && h < OPEN ? 'today' : (d >= 1 && d <= 4) || d === 0 ? 'tomorrow' : 'monday',
    yours: shift ? [at(OPEN), at(CLOSE)] : null,
  };
}
