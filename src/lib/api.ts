import type { CheckHit, CheckMiss } from "./questions";
import { PROMPT_COUNT, type Tier } from "./scoring";

export const MAX_INPUT_LENGTH = 100;

export type ApiError = {
  readonly kind: "error";
  readonly reason: "unknown-prompt" | "bad-input";
};
export type CheckResult = CheckHit | CheckMiss | ApiError;

export interface RevealedQuestion {
  readonly slug: string;
  readonly question: string;
  readonly tiers: Readonly<Record<Tier, readonly string[]>>;
}
export type RevealResult =
  | { readonly kind: "ok"; readonly questions: readonly RevealedQuestion[] }
  | ApiError;

export const unknownPrompt: ApiError = {
  kind: "error",
  reason: "unknown-prompt",
};
export const badInput: ApiError = { kind: "error", reason: "bad-input" };

export function parseInput(value: unknown): string | null {
  return typeof value === "string" && value.length <= MAX_INPUT_LENGTH
    ? value
    : null;
}

/** Between 1 and 7 distinct slugs, each one a known prompt. */
export function parseSlugs(
  value: unknown,
  known: ReadonlySet<string>,
): string[] | null {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.length > PROMPT_COUNT
  )
    return null;
  if (!value.every((s): s is string => typeof s === "string" && known.has(s)))
    return null;
  return new Set(value).size === value.length ? value : null;
}
