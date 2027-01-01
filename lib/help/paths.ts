/** The Help Center and its subjects. Kept apart from the words, because the address list of the site reads it everywhere. */
export const TOPICS = ['photos', 'booking', 'payment', 'my-account', 'security', 'technical-support'] as const;
export type Topic = (typeof TOPICS)[number];
export const HELP_PATHS: readonly string[] = ['/user/help-center', ...[...TOPICS, 'payment-methods'].map((t) => `/user/help/${t}`)];
