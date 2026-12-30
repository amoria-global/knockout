// @vitest-environment node
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { PublicEvent } from '@/lib/APIs/public';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {}, replace: () => {} }), usePathname: () => '/', useSearchParams: () => new URLSearchParams() }));
vi.mock('../components/navbar', () => ({ default: () => null }));
import { LanguageProvider } from '../providers/LanguageProvider';
import Event from './Event';

/** The server stands in London time and wrote "8:00 AM where you are" for a visitor in Kigali. The phone then drew the whole page a second time. */
it('the server never says what time it is where the visitor is', () => {
  const event = { id: 'e1', title: 'A wedding', eventDate: '2999-02-08', startTime: '10:00:00', endTime: '12:00:00', eventStatus: 'UPCOMING', timezone: 'Asia/Tokyo' } as unknown as PublicEvent;
  const html = renderToString(<LanguageProvider><Event id="e1" initial={event} /></LanguageProvider>);
  expect(html).toContain('Kigali time');
  expect(html).not.toContain('where you are');
});
