import { mulberry32, randomInt, rngFor, xmur3 } from "./rng";
import { normalize } from "./normalize";
import { TIER_KEYS, TIERS, type ScoredTier, type Tier } from "./scoring";
import { suggest, type AnswerEntry } from "./suggest";

export interface QuestionSummary {
  readonly slug: string;
  readonly question: string;
}

export interface QuestionFile {
  readonly question: string;
  readonly shallows: readonly string[];
  readonly reef: readonly string[];
  readonly deep: readonly string[];
  readonly abyss: readonly string[];
}

export type AnswerIndex = ReadonlyMap<string, AnswerEntry>;

export type CheckHit = {
  readonly kind: "hit";
  readonly tier: Tier;
  readonly canonical: string;
};
export type CheckMiss = {
  readonly kind: "miss";
  readonly suggestions: string[];
};

export function tierList(
  question: QuestionFile,
  tier: Tier,
): readonly string[] {
  return question[TIER_KEYS[tier]];
}

export function pickQuestions(
  seed: string,
  allSlugs: readonly string[],
  count = 7,
): string[] {
  if (allSlugs.length < count)
    throw new Error(`need at least ${count} questions`);
  const slugs = [...allSlugs].sort();
  const rng = mulberry32(xmur3(seed)());
  for (let i = 0; i < count; i++) {
    const j = i + randomInt(rng, slugs.length - i);
    [slugs[i], slugs[j]] = [slugs[j]!, slugs[i]!];
  }
  return slugs.slice(0, count);
}

/** Normalized answer to its entry. The first spelling and tier win when two normalize alike. */
export function buildAnswerIndex(question: QuestionFile): AnswerIndex {
  const index = new Map<string, AnswerEntry>();
  for (const tier of TIERS) {
    for (const canonical of tierList(question, tier)) {
      const key = normalize(canonical);
      if (!index.has(key)) index.set(key, { key, canonical, tier });
    }
  }
  return index;
}

/** 0 means a miss. */
export function tierOf(index: AnswerIndex, input: string): ScoredTier {
  return index.get(normalize(input))?.tier ?? 0;
}

export function checkAnswer(
  index: AnswerIndex,
  input: string,
): CheckHit | CheckMiss {
  const entry = index.get(normalize(input));
  if (entry)
    return { kind: "hit", tier: entry.tier, canonical: entry.canonical };
  return { kind: "miss", suggestions: suggest(input, index.values()) };
}

/** Up to `n` answers from tiers rarer than `hitTier`, fixed by seed, slug and hit tier. */
export function rarerAnswers(
  seed: string,
  slug: string,
  question: QuestionFile,
  hitTier: ScoredTier,
  n = 3,
): { answer: string; tier: Tier }[] {
  const tiers = TIERS.filter((t) => t > hitTier);
  if (tiers.length === 0) return [];
  const rng = rngFor(`${seed}:${slug}:rarer:${hitTier}`);
  const out: { answer: string; tier: Tier }[] = [];
  const seen = new Set<string>();
  const total = tiers.reduce((sum, t) => sum + tierList(question, t).length, 0);
  const want = Math.min(n, total);
  while (out.length < want) {
    const tier = tiers[randomInt(rng, tiers.length)]!;
    const pool = tierList(question, tier);
    const answer = pool[randomInt(rng, pool.length)]!;
    if (seen.has(answer)) continue;
    seen.add(answer);
    out.push({ answer, tier });
  }
  return out;
}
