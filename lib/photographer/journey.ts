import { apiClient } from '@/lib/api/client';
import { getProfileSummary } from '@/lib/APIs/photographers/update-profile/route';

/**
 * Where a photographer stands, in the words of the server (PhotographerJourney in the backend): the same answer staff and the public page work
 * with. The percentage of the profile says how strong it is; it does not say whether somebody can be reviewed, and nobody is stopped by it.
 */
export type Stage = 'UNFINISHED' | 'WAITING' | 'CHANGES' | 'SHOWN' | 'HIDDEN' | 'UNVERIFIED' | 'LOCKED' | 'CLOSED';
export type Need = 'PHOTO' | 'PLACE' | 'SPECIALTY' | 'WORK';
export interface Journey { stage: Stage; needs: Need[]; comment?: string | null; submittedAt?: string | null; decidedAt?: string | null }

type Summary = { profilePicture?: string; address?: string; specialties?: unknown[]; projects?: { projectImage?: string }[]; profileReviewStatus?: string; reviewComment?: string };
/** The same rule read from the profile, for a server that does not answer the question yet. */
export function journeyFrom(p: Summary): Journey {
  const needs: Need[] = [];
  if (!p.profilePicture) needs.push('PHOTO');
  if (!p.address?.trim()) needs.push('PLACE');
  if (!p.specialties?.length) needs.push('SPECIALTY');
  if (!p.projects?.some((x) => x.projectImage?.trim())) needs.push('WORK');
  const said = (p.profileReviewStatus ?? 'PENDING').toUpperCase(), seen = !needs.some((n) => n !== 'WORK');
  return { stage: said === 'ACCEPTED' ? (seen ? 'SHOWN' : 'HIDDEN') : said === 'REJECTED' ? 'CHANGES' : needs.length ? 'UNFINISHED' : 'WAITING', needs, comment: p.reviewComment ?? null };
}

/** Null when nobody could say: then nobody is stopped. */
export async function getJourney(): Promise<Journey | null> {
  const r = await apiClient.get<Journey & { data?: Journey }>('/api/remote/photographer/journey', { retries: 1 }).catch(() => null);
  const d = r?.success ? (r.data?.stage ? r.data : r.data?.data) : null;
  if (d?.stage) return d;
  const s = await getProfileSummary().catch(() => null), p = s?.success ? (s.data?.data as Summary | undefined) : undefined;
  return p ? journeyFrom(p) : null;
}
/** Whether the studio should open by itself: only for somebody who has something left to answer. */
export const wantsStudio = (j: Journey | null) => !!j && (j.stage === 'UNFINISHED' || j.stage === 'CHANGES' || j.stage === 'HIDDEN') && (j.needs.length > 0 || j.stage === 'CHANGES');
