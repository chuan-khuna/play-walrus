"use client";

import { Button } from "@/components/ui/Button";
import { CopyIcon } from "@/components/ui/CopyIcon";
import { DiceIcon } from "@/components/ui/DiceIcon";
import { useCopyLink } from "@/components/seed/useCopyLink";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  dailySeed,
  gameHref,
  parseSeed,
  randomSeed,
  utcDate,
  type Seed,
} from "@/lib/seed";

/**
 * One field for the seed: it shows the current seed, and typing another and
 * pressing Enter plays that game. Inside the field, one icon copies the link
 * and one plays a random seed.
 */
const SYMBOLS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
/** Scramble for this long, then lock one character every LOCK_MS. */
const ROLL_MS = 300;
const LOCK_MS = 90;

export function SeedBar({
  seed,
  invalid,
}: {
  seed: Seed;
  invalid: string | null;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(
    invalid === null
      ? null
      : `"${invalid}" is not a valid seed, so here is today's game.`,
  );
  const input = useRef<HTMLInputElement>(null);
  const copy = useCopyLink(seed);
  const [rolling, setRolling] = useState(false);
  const roll = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  useEffect(() => () => clearInterval(roll.current), []);

  // The game changed, so the roll is over.
  useEffect(() => setRolling(false), [seed]);

  /** Scrambles the field like a slot machine, locking one character at a time, then plays the seed. */
  function playRandom() {
    if (rolling) return;
    const target = randomSeed();
    const field = input.current;
    if (!field || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return go(target);
    setRolling(true);
    setError(null);
    const t0 = performance.now();
    roll.current = setInterval(() => {
      const t = performance.now() - t0;
      const locked = Math.max(0, Math.floor((t - ROLL_MS) / LOCK_MS) + 1);
      field.value = [...target]
        .map((c, i) =>
          i < locked ? c : SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
        )
        .join("");
      if (locked >= target.length) {
        clearInterval(roll.current);
        go(target);
      }
    }, 45);
  }

  function go(next: Seed) {
    setError(null);
    router.push(gameHref(next));
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = parseSeed(input.current?.value);
    if (parsed === null) {
      setError("A seed is 6 characters: digits and letters, no U.");
      return;
    }
    if (parsed !== seed) go(parsed);
    else setError(null);
  }

  return (
    <section className="seedbar" aria-label="Game seed">
      <form className="seed-form" autoComplete="off" onSubmit={onSubmit}>
        <label htmlFor="seed-input" className="label">
          seed
        </label>
        {/* Keyed by seed, so the field resets when the game changes. */}
        <span className="seed-field" key={seed}>
          <input
            id="seed-input"
            ref={input}
            defaultValue={seed}
            maxLength={6}
            spellCheck={false}
            autoCapitalize="characters"
            enterKeyHint="go"
            aria-describedby="seed-error"
            onFocus={(e) => e.currentTarget.select()}
          />
          <button
            type="button"
            className="field-icon"
            style={{ right: 36 }}
            aria-label="Copy link to this game"
            title="Copy link"
            onClick={copy.copy}
          >
            <CopyIcon />
          </button>
          <button
            type="button"
            className={rolling ? "field-icon rolling" : "field-icon"}
            aria-label="Play a random seed"
            title="Play a random seed"
            onClick={playRandom}
          >
            <DiceIcon />
          </button>
        </span>
        <Button small onClick={() => go(dailySeed(utcDate()))}>
          Today&apos;s game
        </Button>
        <span className="copy-status" role="status">
          {copy.state === "ok"
            ? "link copied"
            : copy.state === "failed"
              ? "copy failed"
              : ""}
        </span>
      </form>
      <p id="seed-error" className="error" role="alert" hidden={error === null}>
        {error}
      </p>
    </section>
  );
}
