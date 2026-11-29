"use client";

import { useEffect, useRef, useState } from "react";
import { gameHref, type Seed } from "@/lib/seed";

export type CopyState = "idle" | "ok" | "failed";

/** Copies the link to this seed's game. `state` resets to idle after a moment. */
export function useCopyLink(seed: Seed) {
  const [state, setState] = useState<CopyState>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(
        `${location.origin}${gameHref(seed)}`,
      );
      setState("ok");
    } catch {
      setState("failed");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 1500);
  }

  return { state, copy };
}
