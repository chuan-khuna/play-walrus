"use client";

import { Button } from "../ui/Button";
import { SeedButton } from "./SeedButton";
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
  const [open, setOpen] = useState(invalid !== null);
  const input = useRef<HTMLInputElement>(null);

  function go(next: Seed) {
    setError(null);
    router.push(gameHref(next));
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = parseSeed(input.current?.value);
    if (parsed === null) {
      setError("A seed is 6 characters: digits and letters, no U.");
      setOpen(true);
      return;
    }
    if (input.current) input.current.value = "";
    go(parsed);
  }

  return (
    <section className="seedbar" aria-label="Game seed">
      <div className="seed-show">
        <span className="label">seed</span>
        <SeedButton seed={seed} />
      </div>
      <details
        className="more"
        open={open}
        onToggle={(e) => setOpen(e.currentTarget.open)}
      >
        <summary>Change game</summary>
        <form className="seed-form" autoComplete="off" onSubmit={onSubmit}>
          <label htmlFor="seed-input" className="label">
            enter a seed
          </label>
          <input
            id="seed-input"
            ref={input}
            maxLength={6}
            spellCheck={false}
            autoCapitalize="characters"
            placeholder="ABC123"
            aria-describedby="seed-error"
          />
          <Button small type="submit">
            Load
          </Button>
        </form>
        <p
          id="seed-error"
          className="error"
          role="alert"
          hidden={error === null}
        >
          {error}
        </p>
        <div className="seed-actions">
          <Button small onClick={() => go(dailySeed(utcDate()))}>
            Today&apos;s game
          </Button>
          <Button small onClick={() => go(randomSeed())}>
            New random game
          </Button>
        </div>
      </details>
    </section>
  );
}
