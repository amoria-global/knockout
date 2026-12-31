import type { CardPage } from '@/lib/APIs/public/get-photographers/route';

export type Card = CardPage['content'][number];

/** The picture that shows a photographer's work. The first one is often a logo, so the second goes first when there is one. */
export const work = (c: Card): string[] => {
  const [cover, ...rest] = c.pictures ?? [];
  return [...new Set([...rest, cover].filter(Boolean))] as string[];
};
/** Three full rows of five. */
export const SHEET = 15;
export const withWork = (cards: Card[] | undefined) => (cards ?? []).filter((c) => (c.pictures ?? []).length > 0).slice(0, SHEET);

/** A profile by its short address where it is known. The long one is a redirect. */
export const profileHref = (id: string, slugs?: Record<string, string>) => (slugs?.[id] ? `/photographers/${slugs[id]}` : `/user/photographers/view-profile?id=${encodeURIComponent(id)}`);
