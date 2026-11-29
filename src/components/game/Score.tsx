import type { Ref } from "react";
import { TierCells } from "../ui/TierCells";
import { PROMPT_COUNT, type ScoredTier, type Stage } from "@/lib/scoring";

/** Progress bar, prompt counter, points and the current animal. */
export function Score({
  index,
  locked,
  tiers,
  points,
  stage,
  animalRef,
}: {
  /** Zero-based index of the current prompt. */
  readonly index: number;
  readonly locked: boolean;
  /** Tier scored on each prompt so far, in order. 0 is a miss or skip. */
  readonly tiers: readonly ScoredTier[];
  readonly points: number;
  readonly stage: Stage;
  readonly animalRef: Ref<HTMLDivElement>;
}) {
  const done = index + (locked ? 1 : 0);
  return (
    <div className="hud">
      <TierCells
        tiers={tiers.map((t, i) => (i < done ? t : undefined))}
        current={index}
        label={`Prompt ${done} of ${PROMPT_COUNT} done`}
      />
      <div className="stats">
        <span className="prompt-count">
          {index + 1} / {PROMPT_COUNT}
        </span>
        <span className="points">
          <b>{points}</b> pts
        </span>
        <div className="animal" ref={animalRef}>
          <span aria-hidden="true">{stage.glyph}</span> {stage.name}
        </div>
      </div>
    </div>
  );
}
