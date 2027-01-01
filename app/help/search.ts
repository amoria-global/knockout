import type { Answer } from './answers';

const flat = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ');
const words = (s: string) => flat(s).split(/[^a-z0-9]+/).filter(Boolean);
/** Words that stand in every second question and say nothing about it. */
const EMPTY = new Set(words('a an the i my me is are do does did to of in on it and or but for with you your we our can not no how what when where why who which there be have has was this that at by as so if un une le la les de des du d l et ou mais pour avec je j mon ma mes me vous votre vos nous notre est sont ne n pas que qu qui quoi comment quand pourquoi ce se s il elle on y au aux en dans sur puis ai el los las una unos y o pero para con yo mi mis tu tus su nos se es son no que como cuando donde por lo al del en he ha'));

/** The answers that fit what somebody typed, the best first. Every word may be half written, and accents never matter. */
export function search(list: Answer[], typed: string): Answer[] {
  const all = words(typed), full = all.filter((w) => w.length > 1 && !EMPTY.has(w)), ask = full.length ? full : all.filter((w) => w.length > 2); if (!ask.length) return [];
  const fits = (w: string, t: string) => w === t ? 1 : t.length > 2 && w.startsWith(t) ? .8 : t.length > 4 && w.length > 3 && t.startsWith(w.slice(0, Math.max(4, w.length - 2))) ? .55 : 0;
  const best = (ws: string[], t: string) => ws.reduce((m, w) => Math.max(m, fits(w, t)), 0);
  const got = list.map((x, i) => { const q = words(x.q), also = words(x.also), a = words(x.a); let hit = 0, sum = 0; for (const t of ask) { const p = Math.max(best(q, t) * 4, best(also, t) * 3, fits(also[0] ?? '', t) * 3.6, best(a, t)); if (p > 0) hit++; sum += p; } return { x, i, score: sum * (hit / ask.length), hit }; });
  const top = Math.max(...got.map((g) => g.score));
  return got.filter((g) => g.score > 0 && g.hit >= Math.ceil(ask.length / 3) && g.score >= top * .4).sort((a, b) => b.score - a.score || a.i - b.i).slice(0, 6).map((g) => g.x);
}
