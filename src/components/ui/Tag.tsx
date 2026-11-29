import type { ReactNode } from "react";
import type { ScoredTier } from "@/lib/scoring";

/** A small label coloured by tier. Tier 0 is neutral. */
export function Tag({
  tier = 0,
  children,
}: {
  readonly tier?: ScoredTier;
  readonly children: ReactNode;
}) {
  return <span className={`tag t${tier}`}>{children}</span>;
}
