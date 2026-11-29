import { useEffect, useRef, useState } from "react";
import { TIME_LIMIT_MS, remainingMs, type PromptRecord } from "@/lib/game";

const LOW_MS = 10_000;

/**
 * Countdown for the open prompt. Calls `onExpire` once when time runs out.
 * While `hold` is true (an answer is being checked) it waits, so a slow
 * server never costs the player a hit they sent in time.
 */
export function Timer({
  prompt,
  locked,
  hold,
  onExpire,
}: {
  readonly prompt: PromptRecord;
  readonly locked: boolean;
  readonly hold: boolean;
  readonly onExpire: () => void;
}) {
  const [left, setLeft] = useState(() => remainingMs(prompt, Date.now()));
  const expire = useRef(onExpire);
  expire.current = onExpire;

  useEffect(() => {
    if (locked) return;
    const tick = () => {
      const ms = remainingMs(prompt, Date.now());
      setLeft(ms);
      if (ms === 0 && !hold) expire.current();
    };
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [prompt.openedAt, locked, hold]);

  const seconds = Math.ceil(left / 1000);
  return (
    <div
      className="timer"
      data-low={left <= LOW_MS}
      data-idle={locked}
      role="timer"
      aria-label={`${seconds} seconds left`}
    >
      <div className="timer-bar">
        <i style={{ width: `${locked ? 0 : (left / TIME_LIMIT_MS) * 100}%` }} />
      </div>
      <span className="timer-text">{locked ? "" : `${seconds}s`}</span>
    </div>
  );
}
