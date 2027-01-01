/**
 * The sixteen tours of the User Guide: who each is for, where it ends, and which button of which screen every step points at.
 * The words stand in words/, the place of each button in spots.json. Both, and the pictures in public/guide, belong to these names;
 * docs/USER_GUIDE.md says how to take the pictures again after a screen has changed.
 */
export const WHO = ['guest', 'client', 'photographer', 'organizer', 'earn'] as const;
export type Who = (typeof WHO)[number];
export const IDS = ['photos', 'live', 'join', 'book', 'home', 'photobook', 'ready', 'work', 'plan', 'air', 'sell', 'shelf', 'bind', 'tickets', 'invite', 'payout'] as const;
export type TourId = (typeof IDS)[number];
/** The third: how close the camera may come on a computer (on a phone it then hardly moves), where the whole window matters more than its button. */
export type Stop = readonly [scene: string, spot: string, closest?: number];
export interface Tour { readonly id: TourId; readonly who: Who; /** Where the visitor does it for real. */ readonly go: string; readonly steps: readonly Stop[] }

const LOGIN = '/user/auth/login', JOIN = '/user/auth/signup';
export const TOURS: readonly Tour[] = [
  { id: 'photos', who: 'guest', go: '/user/find-my-photos', steps: [['home', 'photos'], ['mirror', 'selfie'], ['look', 'go'], ['found', 'buy'], ['mirror', 'code']] },
  { id: 'live', who: 'guest', go: '/user/events', steps: [['home', 'events'], ['events', 'watch'], ['event', 'watch'], ['room', 'gift', 1.34], ['event', 'wish'], ['wish', 'words']] },
  { id: 'join', who: 'guest', go: JOIN, steps: [['home', 'join'], ['doors', 'client'], ['name', 'go'], ['login', 'go'], ['login', 'forgot']] },
  { id: 'book', who: 'client', go: '/user/photographers', steps: [['people', 'book'], ['day', 'go', 1.34], ['pack', 'go', 1.34], ['plan', 'go', 1.34], ['send', 'go', 1.34], ['cdeal', 'sign'], ['cpay', 'pay', 1.34], ['cphotos', 'open']] },
  { id: 'home', who: 'client', go: LOGIN, steps: [['chome', 'photos'], ['chome', 'news'], ['chome', 'due'], ['chome', 'theme'], ['chome', 'more'], ['cmenu', 'prefs']] },
  { id: 'photobook', who: 'client', go: LOGIN, steps: [['cbooks', 'new'], ['cbook', 'go', 1.34], ['cbind', 'go', 1.34]] },
  { id: 'ready', who: 'photographer', go: JOIN, steps: [['doors', 'photographer'], ['pprofile', 'face'], ['pprofile', 'missing'], ['pwork', 'add'], ['pprices', 'add']] },
  { id: 'work', who: 'photographer', go: LOGIN, steps: [['pask', 'yes'], ['pdeal', 'sign'], ['pday', 'album'], ['palbum', 'drop'], ['pmoney', 'out'], ['pout', 'go', 1.34]] },
  { id: 'plan', who: 'organizer', go: LOGIN, steps: [['oevents', 'new'], ['owhere', 'event'], ['oevent', 'publish'], ['oshare', 'qr'], ['oevent', 'wishes']] },
  { id: 'air', who: 'organizer', go: LOGIN, steps: [['ohost', 'host'], ['oposter', 'go', 1.34], ['oready', 'live'], ['oready', 'invite'], ['olive', 'videos']] },
  // Everything that brings money in. Most of it is for photographers; any account can sell tickets and get paid.
  { id: 'sell', who: 'earn', go: LOGIN, steps: [['pdash', 'sell'], ['psell', 'guests', 1.34], ['pguests', 'go', 1.34], ['ptitle', 'go', 1.34], ['pprice', 'go', 1.34]] },
  { id: 'shelf', who: 'earn', go: LOGIN, steps: [['psell', 'own', 1.34], ['pown', 'go', 1.34], ['pownname', 'go', 1.34], ['pownprice', 'go', 1.34], ['pitems', 'add', 1.34], ['pshelf', 'send']] },
  { id: 'bind', who: 'earn', go: LOGIN, steps: [['pgot', 'got'], ['pgotten', 'book', 1.34], ['porder', 'move'], ['pbench', 'back']] },
  { id: 'tickets', who: 'earn', go: LOGIN, steps: [['ohost', 'host', 1.34], ['oticket', 'paid', 1.34], ['oready', 'invite'], ['room', 'gift', 1.34], ['owallet', 'out']] },
  { id: 'invite', who: 'earn', go: LOGIN, steps: [['pkeeptop', 'now', 1.34], ['pkeep', 'copy', 1.34], ['pkeep', 'share']] },
  { id: 'payout', who: 'earn', go: LOGIN, steps: [['pacc', 'add', 1.34], ['paccnew', 'go', 1.34], ['pcheck', 'check', 1.34], ['psafe', 'two', 1.34], ['pmoney', 'out'], ['pout', 'go', 1.34]] },
];
export const tourOf = (id: TourId) => TOURS.find((t) => t.id === id)!;
export const isTour = (id: string): id is TourId => (IDS as readonly string[]).includes(id);

/** d: a computer, p: a phone. */
export type Device = 'd' | 'p';
/** Browsers keep a picture for a month, so pictures that are taken again need the next number here. */
export const SET = 1;
export const picture = (scene: string, device: Device, locale: string, theme: 'light' | 'dark') => `/guide/${SET}/${scene}-${device}-${locale}-${theme}.webp`;
