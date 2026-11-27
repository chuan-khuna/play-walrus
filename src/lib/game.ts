import { PROMPT_COUNT, TIER_POINTS, type ScoredTier, type Tier } from "./scoring";
import type { Seed } from "./seed";

export type Attempt =
  | { readonly outcome: "miss"; readonly text: string; readonly at: number }
  | { readonly outcome: "hit"; readonly text: string; readonly at: number; readonly tier: Tier; readonly canonical: string };

export interface PromptRecord {
  readonly slug: string;
  readonly attempts: readonly Attempt[];
  readonly skipped: boolean;
}

export type Idle = { readonly phase: "idle" };
export type Playing = {
  readonly phase: "playing";
  readonly seed: Seed;
  readonly startedAt: number;
  readonly index: number;
  readonly prompts: readonly PromptRecord[];
};
export type Finished = {
  readonly phase: "finished";
  readonly seed: Seed;
  readonly startedAt: number;
  readonly finishedAt: number;
  readonly prompts: readonly PromptRecord[];
};
export type Game = Idle | Playing | Finished;

export type Verdict = { readonly kind: "hit"; readonly tier: Tier; readonly canonical: string } | { readonly kind: "miss" };

export const idle: Idle = { phase: "idle" };

export function start(seed: Seed, slugs: readonly string[], at: number): Playing {
  return {
    phase: "playing",
    seed,
    startedAt: at,
    index: 0,
    prompts: slugs.map((slug) => ({ slug, attempts: [], skipped: false })),
  };
}

export function hitOf(prompt: PromptRecord): Extract<Attempt, { outcome: "hit" }> | undefined {
  const last = prompt.attempts.at(-1);
  return last?.outcome === "hit" ? last : undefined;
}

/** A hit or a skip locks the prompt. Misses never do. */
export function isLocked(prompt: PromptRecord): boolean {
  return prompt.skipped || hitOf(prompt) !== undefined;
}

export function promptTier(prompt: PromptRecord): ScoredTier {
  return hitOf(prompt)?.tier ?? 0;
}

export function totalPoints(prompts: readonly PromptRecord[]): number {
  return prompts.reduce((sum, p) => sum + TIER_POINTS[promptTier(p)], 0);
}

function withCurrent(state: Playing, change: (p: PromptRecord) => PromptRecord): Playing {
  return { ...state, prompts: state.prompts.map((p, i) => (i === state.index ? change(p) : p)) };
}

/** Records one try at the current prompt. A miss costs nothing and the player may try again. */
export function attempt(state: Game, text: string, verdict: Verdict, at: number): Game {
  if (state.phase !== "playing" || isLocked(state.prompts[state.index]!)) return state;
  const next: Attempt =
    verdict.kind === "hit"
      ? { outcome: "hit", text, at, tier: verdict.tier, canonical: verdict.canonical }
      : { outcome: "miss", text, at };
  return withCurrent(state, (p) => ({ ...p, attempts: [...p.attempts, next] }));
}

export function skip(state: Game): Game {
  if (state.phase !== "playing" || isLocked(state.prompts[state.index]!)) return state;
  return withCurrent(state, (p) => ({ ...p, skipped: true }));
}

/** Moves past a locked prompt. Does nothing while the prompt is still open. */
export function next(state: Game, at: number): Game {
  if (state.phase !== "playing" || !isLocked(state.prompts[state.index]!)) return state;
  if (state.index + 1 >= PROMPT_COUNT) {
    return { phase: "finished", seed: state.seed, startedAt: state.startedAt, finishedAt: at, prompts: state.prompts };
  }
  return { ...state, index: state.index + 1 };
}
