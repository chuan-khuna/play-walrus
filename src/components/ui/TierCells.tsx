import { PROMPT_COUNT, type ScoredTier } from "@/lib/scoring";

/**
 * One cell per prompt, coloured by the tier scored. A cell with no entry in
 * `tiers` is still to play. `current` outlines the prompt being played.
 */
export function TierCells({
  tiers,
  current,
  label,
}: {
  readonly tiers: readonly (ScoredTier | undefined)[];
  readonly current?: number;
  readonly label: string;
}) {
  return (
    <div className="progress" role="img" aria-label={label}>
      {Array.from({ length: PROMPT_COUNT }, (_, i) => {
        const tier = tiers[i];
        return (
          <i
            key={i}
            className={
              tier !== undefined
                ? `t${tier}`
                : i === current
                  ? "cur"
                  : undefined
            }
          />
        );
      })}
    </div>
  );
}
