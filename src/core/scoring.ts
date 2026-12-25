export type Stars = 1 | 2 | 3;

/** Three stars at the target, two at par, one for finishing. A hint takes one away. */
export function starsFor(cost: number, target: number, par: number, hinted: boolean): Stars {
  const base = cost <= target ? 3 : cost <= par ? 2 : 1;
  return Math.max(1, base - (hinted ? 1 : 0)) as Stars;
}
