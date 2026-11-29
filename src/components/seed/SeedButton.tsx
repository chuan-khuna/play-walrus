"use client";

import { useEffect, useRef, useState } from "react";
import { gameHref, type Seed } from "@/lib/seed";

/** The seed as a button. Pressing it copies the link to this game. */
export function SeedButton({
  seed,
  status = true,
}: {
  readonly seed: Seed;
  /** Show the short "link copied" note beside the button. */
  readonly status?: boolean;
}) {
  const [copied, setCopied] = useState<"idle" | "ok" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(
        `${location.origin}${gameHref(seed)}`,
      );
      setCopied("ok");
    } catch {
      setCopied("failed");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied("idle"), 1500);
  }

  return (
    <>
      <button
        type="button"
        className="seed seed-button"
        aria-label={`Copy link to seed ${seed}`}
        onClick={copyLink}
      >
        {seed}
      </button>
      {status && (
        <span className="copy-status" role="status">
          {copied === "ok"
            ? "link copied"
            : copied === "failed"
              ? "copy failed"
              : "click to copy link"}
        </span>
      )}
      {!status && (
        <span className="sr-only" role="status">
          {copied === "ok"
            ? "link copied"
            : copied === "failed"
              ? "copy failed"
              : ""}
        </span>
      )}
    </>
  );
}
