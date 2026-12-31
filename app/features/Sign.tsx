import type { FeatureId } from '@/lib/features/list';

/** The signs engraved on the dial: one line, 24 by 24. */
const D: Record<FeatureId, string> = {
  book: 'M4 8h3.6L9 5.5h6L16.4 8H20v11H4zM12 16.5a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6z',
  live: 'M12 13.8a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zM7.8 16.2a6 6 0 0 1 0-8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 19a10 10 0 0 1 0-14M19 5a10 10 0 0 1 0 14',
  find: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M9 10v.01M15 10v.01M8.8 14.2a4.2 4.2 0 0 0 6.4 0',
  sell: 'M4 4h8l8.5 8.5-8 8L4 12zM8.3 8.3v.01',
  memory: 'M12 6.5C10 5 7 4.5 3.5 4.8v13.4C7 18 10 18.5 12 20c2-1.5 5-2 8.5-1.8V4.8C17 4.5 14 5 12 6.5zM12 6.5V20',
  wishes: 'M4 5h16v11h-8l-4.5 4v-4H4zM10.3 8.2v4.6l4-2.3z',
  events: 'M4 6h16v14H4zM4 10.5h16M8.5 3.5V8M15.5 3.5V8M9.5 15.2l1.9 1.9 3.3-3.6',
  work: 'M3.5 5h17v11h-17zM9 20h6M12 16v4M8 12.5V10.5M12 12.5V8.5M16 12.5V9.7',
};
export default function Sign({ id, size = 26 }: { id: FeatureId; size?: number }) {
  return <svg className="fd-sign" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={D[id]} /></svg>;
}
