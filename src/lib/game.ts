import {
  PROMPT_COUNT,
  TIER_POINTS,
  type ScoredTier,
  type Tier,
} from "./scoring";
import type { Seed } from "./seed";

export type Attempt =
  | { readonly outcome: "miss"; readonly text: string; readonly at: number }
  | {
      readonly outcome: "hit";
      readonly text: string;
      readonly at: number;
      readonly tier: Tier;
      readonly canonical: string;
    };

export interface PromptRecord {
  readonly slug: string;
  readonly attempts: readonly Attempt[];
  readonly skipped: boolean;
  /** When the prompt appeared. The clock for its time limit starts here. */
  readonly openedAt?: number;
  /** The time limit ran out before a hit or a skip. */
  readonly timedOut?: boolean;
}

/** Time the player has for one prompt. */
export const TIME_LIMIT_MS = 30_000;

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

export type Verdict =
  | { readonly kind: "hit"; readonly tier: Tier; readonly canonical: string }
  | { readonly kind: "miss" };

export const idle: Idle = { phase: "idle" };

export function start(
  seed: Seed,
  slugs: readonly string[],
  at: number,
): Playing {
  return {
    phase: "playing",
    seed,
    startedAt: at,
    index: 0,
    prompts: slugs.map((slug, i) => ({
      slug,
      attempts: [],
      skipped: false,
      ...(i === 0 ? { openedAt: at } : {}),
    })),
  };
}

export function hitOf(
  prompt: PromptRecord,
): Extract<Attempt, { outcome: "hit" }> | undefined {
  const last = prompt.attempts.at(-1);
  return last?.outcome === "hit" ? last : undefined;
}

/** A hit, a skip or a timeout locks the prompt. Misses never do. */
export function isLocked(prompt: PromptRecord): boolean {
  return (
    prompt.skipped || prompt.timedOut === true || hitOf(prompt) !== undefined
  );
}

/** Milliseconds left on an open prompt. A prompt without a start time has the full limit. */
export function remainingMs(prompt: PromptRecord, now: number): number {
  if (prompt.openedAt === undefined) return TIME_LIMIT_MS;
  return Math.max(0, prompt.openedAt + TIME_LIMIT_MS - now);
}

export function promptTier(prompt: PromptRecord): ScoredTier {
  return hitOf(prompt)?.tier ?? 0;
}

export function totalPoints(prompts: readonly PromptRecord[]): number {
  return prompts.reduce((sum, p) => sum + TIER_POINTS[promptTier(p)], 0);
}

function withCurrent(
  state: Playing,
  change: (p: PromptRecord) => PromptRecord,
): Playing {
  return {
    ...state,
    prompts: state.prompts.map((p, i) => (i === state.index ? change(p) : p)),
  };
}

/** Records one try at the current prompt. A miss costs nothing and the player may try again. */
export function attempt(
  state: Game,
  text: string,
  verdict: Verdict,
  at: number,
): Game {
  if (state.phase !== "playing" || isLocked(state.prompts[state.index]!))
    return state;
  const next: Attempt =
    verdict.kind === "hit"
      ? {
          outcome: "hit",
          text,
          at,
          tier: verdict.tier,
          canonical: verdict.canonical,
        }
      : { outcome: "miss", text, at };
  return withCurrent(state, (p) => ({ ...p, attempts: [...p.attempts, next] }));
}

export function skip(state: Game): Game {
  if (state.phase !== "playing" || isLocked(state.prompts[state.index]!))
    return state;
  return withCurrent(state, (p) => ({ ...p, skipped: true }));
}

/** The clock ran out on the current prompt. It scores nothing and locks like a skip. */
export function timeUp(state: Game): Game {
  if (state.phase !== "playing" || isLocked(state.prompts[state.index]!))
    return state;
  return withCurrent(state, (p) => ({ ...p, timedOut: true }));
}

/** Starts the clock on the current prompt if it has none, such as a game saved before time limits. */
export function openCurrent(state: Game, at: number): Game {
  if (state.phase !== "playing") return state;
  const current = state.prompts[state.index]!;
  if (current.openedAt !== undefined || isLocked(current)) return state;
  return withCurrent(state, (p) => ({ ...p, openedAt: at }));
}

/** Moves past a locked prompt. Does nothing while the prompt is still open. */
export function next(state: Game, at: number): Game {
  if (state.phase !== "playing" || !isLocked(state.prompts[state.index]!))
    return state;
  if (state.index + 1 >= PROMPT_COUNT) {
    return {
      phase: "finished",
      seed: state.seed,
      startedAt: state.startedAt,
      finishedAt: at,
      prompts: state.prompts,
    };
  }
  return {
    ...state,
    index: state.index + 1,
    prompts: state.prompts.map((p, i) =>
      i === state.index + 1 ? { ...p, openedAt: at } : p,
    ),
  };
}
