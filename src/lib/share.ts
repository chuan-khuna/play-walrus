import { totalPoints, promptTier, type PromptRecord } from "./game";
import { MAX_POINTS, TIER_SQUARES, stageFor } from "./scoring";

export function shareText(
  seed: string,
  prompts: readonly PromptRecord[],
  url: string,
): string {
  const points = totalPoints(prompts);
  const stage = stageFor(points);
  return [
    "Walrus 🦭 the daily game for Python developers",
    prompts.map((p) => TIER_SQUARES[promptTier(p)]).join(""),
    `${points}/${MAX_POINTS} points, reached ${stage.glyph} ${stage.name}`,
    `Seed ${seed}`,
    url,
  ].join("\n");
}
