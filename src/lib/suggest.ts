import { normalize } from "./normalize";
import type { Tier } from "./scoring";

export interface AnswerEntry {
  readonly key: string;
  readonly canonical: string;
  readonly tier: Tier;
}

export const MAX_SUGGESTIONS = 3;

/** Largest edit distance still worth suggesting for an input of `n` normalized characters. */
export function maxDistance(n: number): number {
  if (n <= 3) return 0;
  if (n <= 6) return 1;
  if (n <= 10) return 2;
  return 3;
}

/** Optimal string alignment distance, or `cap + 1` as soon as it must exceed `cap`. */
export function osaDistance(
  a: readonly string[],
  b: readonly string[],
  cap: number,
): number {
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  let older: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  let prevMin = 0;
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        v = Math.min(v, older[j - 2]! + 1);
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    // A transposition reads two rows back, so one row above the cap is not yet final.
    if (rowMin > cap && prevMin > cap) return cap + 1;
    older = prev;
    prev = cur;
    prevMin = rowMin;
  }
  return Math.min(prev[b.length]!, cap + 1);
}

/** Up to three stored spellings close to `input`: nearest first, then more common tier, then alphabetical. */
export function suggest(
  input: string,
  entries: Iterable<AnswerEntry>,
  limit = MAX_SUGGESTIONS,
): string[] {
  const chars = [...normalize(input)];
  const cap = maxDistance(chars.length);
  if (cap === 0) return [];
  const found: { entry: AnswerEntry; distance: number }[] = [];
  for (const entry of entries) {
    const d = osaDistance(chars, [...entry.key], cap);
    if (d <= cap) found.push({ entry, distance: d });
  }
  found.sort(
    (x, y) =>
      x.distance - y.distance ||
      x.entry.tier - y.entry.tier ||
      (x.entry.canonical < y.entry.canonical
        ? -1
        : x.entry.canonical > y.entry.canonical
          ? 1
          : 0),
  );
  return found.slice(0, limit).map((f) => f.entry.canonical);
}
