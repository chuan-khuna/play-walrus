export type Tier = 1 | 2 | 3 | 4;
export type ScoredTier = 0 | Tier;

export const TIERS: readonly Tier[] = [1, 2, 3, 4];
export const TIER_POINTS: Record<ScoredTier, number> = {
  0: 0,
  1: 1,
  2: 3,
  3: 7,
  4: 15,
};
export const TIER_LABELS: Record<ScoredTier, string> = {
  0: "miss",
  1: "shallows",
  2: "reef",
  3: "deep",
  4: "abyss",
};
/** The key of each tier's answer list in a question file, rarest last. */
export const TIER_KEYS = { 1: "shallows", 2: "reef", 3: "deep", 4: "abyss" } as const satisfies Record<Tier, string>;
export const TIER_SQUARES: Record<ScoredTier, string> = {
  0: "⬜",
  1: "🟩",
  2: "🟦",
  3: "🟪",
  4: "🟨",
};
export const PROMPT_COUNT = 7;
export const MAX_POINTS = PROMPT_COUNT * TIER_POINTS[4];

export interface Stage {
  readonly name: string;
  readonly minPoints: number;
}

export const STAGES: readonly Stage[] = [
  { name: "Intern", minPoints: 0 },
  { name: "Junior Developer", minPoints: 10 },
  { name: "Mid-level Developer", minPoints: 30 },
  { name: "Senior Developer", minPoints: 55 },
  { name: "Principal Engineer", minPoints: 80 },
];

export function stageFor(points: number): Stage {
  let stage = STAGES[0]!;
  for (const s of STAGES) if (points >= s.minPoints) stage = s;
  return stage;
}

export function stageIndex(points: number): number {
  return STAGES.indexOf(stageFor(points));
}
