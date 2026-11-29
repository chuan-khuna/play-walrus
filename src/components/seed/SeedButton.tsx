"use client";

import type { Seed } from "@/lib/seed";
import { useCopyLink } from "@/components/seed/useCopyLink";

/** The seed as a button. Pressing it copies the link to this game. */
export function SeedButton({ seed }: { readonly seed: Seed }) {
  const { state, copy } = useCopyLink(seed);
  return (
    <>
      <button
        type="button"
        className="seed seed-button"
        aria-label={`Copy link to seed ${seed}`}
        onClick={copy}
      >
        {seed}
      </button>
      <span className="sr-only" role="status">
        {state === "ok"
          ? "link copied"
          : state === "failed"
            ? "copy failed"
            : ""}
      </span>
    </>
  );
}
