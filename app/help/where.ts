import { localPath } from '@/lib/i18n/paths';
import type { Where } from './answers';

const PATHS: Record<Where, string> = { find: '/user/find-my-photos', photographers: '/user/photographers', events: '/user/events', methods: '/user/help/payment-methods', join: '/user/auth/signup', reset: '/user/auth/forgotpswd', remove: '/user/delete-account', app: '/get-app', contact: '/user/contact_us', safety: '/user/trust-safety', live: '/user/help/technical-support#live' };
/** The address of the page that does what an answer speaks of, in the visitor's language where there is one. */
export const whereTo = (w: Where, l: 'en' | 'fr' | 'es') => { const [path, hash] = PATHS[w].split('#'); return localPath(path, l) + (hash ? `#${hash}` : ''); };
