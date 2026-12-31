/**
 * The eight things Connekyt does, in the order of the mode dial. One list feeds the dial, the addresses, the sitemap and the structured
 * data, so a feature cannot be on one of them and missing on another. The words are in app/features/words.
 */
export const FEATURE_LIST = [
  { id: 'book', slug: 'book-creators', go: '/user/photographers', photo: '/about/for-pro.webp', at: '58% 30%' },
  { id: 'live', slug: 'live-streaming', go: '/user/events', photo: '/booking/concert.webp', at: '50% 40%' },
  { id: 'find', slug: 'find-photos', go: '/user/find-my-photos', photo: '/about/for-you.webp', at: '50% 30%' },
  { id: 'sell', slug: 'sell-moments', go: '/user/auth/signup?userType=Photographer', photo: '/about/v-new.webp', at: '50% 45%' },
  { id: 'memory', slug: 'digital-memory-book', go: '/user/auth/login', photo: '/about/dance-t.webp', at: '50% 42%' },
  { id: 'wishes', slug: 'memory-wishes', go: '/user/events', photo: '/sign/login.webp', at: '50% 30%' },
  { id: 'events', slug: 'event-management', go: '/user/photographers?post=1', photo: '/about/for-host.webp', at: '50% 60%' },
  { id: 'work', slug: 'creator-workspace', go: '/user/auth/signup?userType=Photographer', photo: '/about/v-grow.webp', at: '50% 25%' },
] as const;
export type FeatureId = (typeof FEATURE_LIST)[number]['id'];
export const featurePath = (slug: string) => `/features/${slug}`;
export const featureBySlug = (slug: string) => FEATURE_LIST.find((f) => f.slug === slug);
export const FEATURE_PATHS = ['/features', ...FEATURE_LIST.map((f) => featurePath(f.slug))];
