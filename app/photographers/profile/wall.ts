/** How many of the four columns and how many rows each photo takes, so that the wall is full to its last corner whatever the number. */
export function wallOf(n: number): [number, number][] {
  const end: [number, number][][] = [[], [[4, 2]], [[2, 2], [2, 2]], [[2, 2], [2, 1], [2, 1]], [[2, 2], [2, 1], [1, 1], [1, 1]]];
  const out: [number, number][] = [];
  for (; n >= 5; n -= 5) out.push([2, 2], [1, 1], [1, 1], [1, 1], [1, 1]);
  return [...out, ...end[n]];
}
