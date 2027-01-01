import { localPath } from '@/lib/i18n/paths';
import type { TourId } from '../guide/tours';
import type { Where } from './answers';

const PATHS: Record<Where, string> = { find: '/user/find-my-photos', photographers: '/user/photographers', events: '/user/events', methods: '/user/help/payment-methods', join: '/user/auth/signup', reset: '/user/auth/forgotpswd', remove: '/user/privacy-policy#delete-account', app: '/get-app', contact: '/user/contact_us', safety: '/user/trust-safety', live: '/user/help/technical-support#live' };
/** The address of the page that does what an answer speaks of, in the visitor's language where there is one. */
export const whereTo = (w: Where, l: 'en' | 'fr' | 'es') => { const [path, hash] = PATHS[w].split('#'); return localPath(path, l) + (hash ? `#${hash}` : ''); };
/** Answers that the User Guide also shows, button by button. */
const SHOWN: Record<string, TourId> = { 'find-photos': 'photos', 'album-code': 'photos', watch: 'live', wish: 'live', book: 'book', 'after-booking': 'book', 'when-pay': 'book', become: 'ready', withdraw: 'payout', 'sell-photos': 'sell', 'keep-more': 'invite', 'ticket-money': 'tickets', upload: 'work', 'go-live': 'air', 'account-kind': 'join' };
export const shownAt = (id: string, l: 'en' | 'fr' | 'es') => (SHOWN[id] ? `${localPath('/user/guide', l)}#${SHOWN[id]}` : null);
export const SHOW = { en: 'Show me', fr: 'Montrez-moi', es: 'Muéstrame' };
