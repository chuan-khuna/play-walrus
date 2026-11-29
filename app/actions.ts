"use server";

import {
  badInput,
  parseInput,
  parseSlugs,
  unknownPrompt,
  type CheckResult,
  type RevealResult,
} from "@/lib/api";
import { checkAnswer as judge } from "@/lib/questions";
import { TIERS, TIER_KEYS } from "@/lib/scoring";
import { knownSlugs, loadQuestion } from "@/server/questions";

export async function checkAnswer(
  slug: string,
  input: string,
): Promise<CheckResult> {
  const text = parseInput(input);
  if (text === null) return badInput;
  if (typeof slug !== "string" || !(await knownSlugs()).has(slug))
    return unknownPrompt;
  const { index } = await loadQuestion(slug);
  return judge(index, text);
}

/**
 * The server keeps no game state, so it cannot tell a finished game from a request made mid-game.
 * Anyone who calls this directly can read the answers for those prompts.
 */
export async function revealGame(slugs: string[]): Promise<RevealResult> {
  const known = await knownSlugs();
  const valid = parseSlugs(slugs, known);
  if (valid === null) return unknownPrompt;
  const questions = await Promise.all(
    valid.map(async (slug) => {
      const { file } = await loadQuestion(slug);
      return {
        slug,
        question: file.question,
        tiers: Object.fromEntries(
          TIERS.map((t) => [t, file[TIER_KEYS[t]]]),
        ) as Record<(typeof TIERS)[number], readonly string[]>,
      };
    }),
  );
  return { kind: "ok", questions };
}
