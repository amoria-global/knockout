/** The few signs the shop needs, drawn as lines, so that no icon font has to be loaded for them. */
const PATHS = {
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.5 15.5 20 20', close: 'M5 5l14 14M19 5 5 19', check: 'm5 12.5 4.5 4.5L19 7.5', plus: 'M12 5v14M5 12h14',
  left: 'm15 5-7 7 7 7', right: 'm9 5 7 7-7 7', filters: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8v4.4M9 14.8v4.4', bag: 'M5.5 8h13l1 12h-15zM9 10V7a3 3 0 0 1 6 0v3', trash: 'M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13',
  heart: 'M12 20S4 15.2 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15.2 12 20 12 20Z', share: 'M12 15V4M8 7.5 12 3.5l4 4M5 12v8h14v-8', expand: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', wall: 'M4 4h16v16H4zM8 8h8v8H8z',
  key: 'M8 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM11.5 12H20v3M16.5 12v2.5', lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3', muted: 'M5 10v4h3l4 3.5v-11L8 10zM16 10l4 4M20 10l-4 4', sound: 'M5 10v4h3l4 3.5v-11L8 10zM15.5 9.5a4 4 0 0 1 0 5M18 7a7.5 7.5 0 0 1 0 10', undo: 'M8 5 4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11h-3',
  pin: 'M12 21s7-6.3 7-11.5a7 7 0 0 0-14 0C5 14.7 12 21 12 21ZM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z', home: 'M4 11.5 12 4.5l8 7M6 10v10h12V10M10 20v-6h4v6',
  pen: 'M4 20l1-4.5L16.5 4 20 7.5 8.5 19 4 20ZM14 6.5 17.5 10', film: 'M4 7h11v10H4zM15 11l5-3v8l-5-3', people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM3 20c0-3.6 2.6-6 6-6s6 2.4 6 6M16.5 4.6a3.4 3.4 0 0 1 0 6.3M18 14.4c1.9.9 3 2.9 3 5.6',
  camera: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z', play: 'M8 5v14l11-7z', pause: 'M8 5v14M16 5v14',
} as const;
export type Sign = keyof typeof PATHS;
export default function Icon({ name, size = 20, solid = false }: { name: Sign; size?: number; solid?: boolean }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill={solid ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={name === 'pause' ? 4 : 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>;
}
