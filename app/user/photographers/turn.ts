/**
 * Everybody gets a turn at the front. The order is mixed by the day, the same for all visitors on that day, and has nothing to do with who
 * joined last, who pays or who is popular. A photographer who stands last today stands somewhere else tomorrow.
 */
export const placeOf = (id: string, day: number): number => { let h = (day * 2654435761) >>> 0; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
export const inTurn = <T extends { id: string }>(list: T[], day: number): T[] => [...list].sort((a, b) => placeOf(a.id, day) - placeOf(b.id, day));
