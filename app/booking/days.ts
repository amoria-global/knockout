/** Days people marry and celebrate on. */
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** The next Saturdays (or another weekday) on which the photographer is free, at most half a year ahead. Today is not offered. */
export function freeDays(taken: (day: string) => boolean, n = 4, weekday = 6, from = new Date()): string[] {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 1, 12), out: string[] = [];
  while (d.getDay() !== weekday) d.setDate(d.getDate() + 1);
  for (let i = 0; i < 26 && out.length < n; i++, d.setDate(d.getDate() + 7)) if (!taken(iso(d))) out.push(iso(d));
  return out;
}
/** The event as a file every calendar understands. Without an end it lasts until midnight, since nobody has said when it is over. */
export function calendarFile(e: { title: string; day: string; start: string; end?: string; place?: string; words?: string }): string {
  const text = (v: string) => v.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1'), at = (time: string, day = e.day) => `${day.replace(/-/g, '')}T${time.slice(0, 5).replace(':', '')}00`;
  const next = () => { const d = new Date(`${e.day}T12:00:00`); d.setDate(d.getDate() + 1); return iso(d); }, end = e.end ? at(e.end, e.end <= e.start ? next() : e.day) : at('23:59');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Connekyt//Booking//EN', 'BEGIN:VEVENT', `UID:${at(e.start)}-${Math.abs([...e.title].reduce((a, x) => (a * 31 + x.charCodeAt(0)) | 0, 7))}@connekyt.com`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART;TZID=Africa/Kigali:${at(e.start)}`, `DTEND;TZID=Africa/Kigali:${end}`, `SUMMARY:${text(e.title)}`, ...(e.place ? [`LOCATION:${text(e.place)}`] : []), ...(e.words ? [`DESCRIPTION:${text(e.words)}`] : []), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
