import { useCallback, useEffect, useMemo, useState } from 'react';
import { API_ENDPOINTS } from '@/lib/api/config';
import { apiClient } from '@/lib/api/client';
import { getFAQs, type FAQ } from '@/lib/APIs/public';
import type { Topic } from '@/lib/help/paths';
import type { Answer } from './answers';

/**
 * The team can add a question in the admin. Nine old ones are on the server since 2026, and ours answer them in three languages and by
 * today's rules, so those stay hidden while nobody has touched them: each is known here by the start of its answer. A new one, or an old
 * one the team has rewritten, is shown with the others. Votes still reach the server for the questions it knows.
 */
const OLD: [starts: string, ours: string][] = [
  ['Browse our photographers, select one', 'book'], ['Registering as even  coardinator', 'account-kind'], ['We accept mobile money (MTN, Airtel), bank', 'ways-to-pay'], ['Yes, you can cancel or reschedule up to 48', 'cancel'], ['Delivery times vary by photographer', 'delivery'],
  ['Yes, all photographers on Connekyt go through', 'checked'], ['We have a satisfaction guarantee policy', 'not-happy'], ['Sign up as a photographer, complete your', 'become'], ['Yes! Connekyt is available on both iOS', 'app'],
];
const SUBJECT: [RegExp, Topic][] = [[/book|deliver/i, 'booking'], [/pay|refund|money|price/i, 'payment'], [/regist|account|general|photographers/i, 'my-account'], [/trust|safe|secur|priva/i, 'security'], [/photo|event|live|album/i, 'photos']];
const old = (f: FAQ) => OLD.find(([s]) => f.answer.trim().startsWith(s))?.[1];
export const fromTeam = (list: FAQ[]): Answer[] => list.filter((f) => f.question && f.answer && !old(f)).map((f) => ({ id: `team-${f.id}`, topic: SUBJECT.find(([r]) => r.test(f.category ?? ''))?.[1] ?? 'technical-support', q: f.question, a: f.answer, also: f.category ?? '' }));

export function useTeam(ours: Answer[]) {
  const [list, setList] = useState<FAQ[]>([]);
  useEffect(() => { let gone = false; getFAQs().then((r) => { if (!gone && r.success && Array.isArray(r.data)) setList(r.data); }).catch(() => {}); return () => { gone = true; }; }, []);
  const answers = useMemo(() => [...ours, ...fromTeam(list)], [ours, list]);
  const vote = useCallback((id: string, say: 'yes' | 'no') => { const f = list.find((x) => id === `team-${x.id}` || old(x) === id); if (f) void apiClient.post(`${API_ENDPOINTS.PUBLIC.FAQS}/${f.id}/vote`, { vote: say }, { skipAuth: true, retries: 0 }).catch(() => {}); }, [list]);
  return { answers, vote };
}
