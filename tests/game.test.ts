import { describe, expect, test } from "bun:test";
import {
  attempt,
  hitOf,
  idle,
  TIME_LIMIT_MS,
  isLocked,
  next,
  openCurrent,
  promptTier,
  remainingMs,
  skip,
  start,
  timeUp,
  totalPoints,
  type Finished,
  type Game,
  type Playing,
} from "../src/lib/game";
import { parseSeed } from "../src/lib/seed";

const seed = parseSeed("ABC123")!;
const slugs = ["a", "b", "c", "d", "e", "f", "g"];
const miss = { kind: "miss" } as const;
const hit = (tier: 1 | 2 | 3 | 4, canonical = "X") =>
  ({ kind: "hit", tier, canonical }) as const;

const playing = (g: Game): Playing => {
  if (g.phase !== "playing")
    throw new Error(`expected playing, got ${g.phase}`);
  return g;
};

describe("game", () => {
  test("plays seven prompts then finishes", () => {
    let s: Game = start(seed, slugs, 100);
    for (let i = 0; i < 6; i++) {
      s = next(attempt(s, "x", hit(1), 101), 102);
      expect(playing(s).index).toBe(i + 1);
    }
    s = next(skip(s), 200);
    expect(s.phase).toBe("finished");
    const done = s as Finished;
    expect(done.startedAt).toBe(100);
    expect(done.finishedAt).toBe(200);
    expect(done.prompts).toHaveLength(7);
    expect(totalPoints(done.prompts)).toBe(6);
  });

  test("a miss costs nothing and does not lock the prompt", () => {
    let s = attempt(start(seed, slugs, 0), "pyhton", miss, 1);
    expect(isLocked(playing(s).prompts[0]!)).toBe(false);
    expect(totalPoints(playing(s).prompts)).toBe(0);
    expect(next(s, 2)).toBe(s);
  });

  test("miss then hit scores the hit and records both tries in order", () => {
    let s = attempt(start(seed, slugs, 0), "pyhton", miss, 1);
    s = attempt(s, "python", hit(1, "Python"), 2);
    const p = playing(s).prompts[0]!;
    expect(p.attempts.map((a) => [a.text, a.outcome, a.at])).toEqual([
      ["pyhton", "miss", 1],
      ["python", "hit", 2],
    ]);
    expect(hitOf(p)?.canonical).toBe("Python");
    expect(promptTier(p)).toBe(1);
    expect(totalPoints(playing(s).prompts)).toBe(1);
  });

  test("repeated misses are all recorded without limit", () => {
    let s: Game = start(seed, slugs, 0);
    for (let i = 0; i < 25; i++) s = attempt(s, `try${i}`, miss, i);
    expect(playing(s).prompts[0]!.attempts).toHaveLength(25);
    expect(isLocked(playing(s).prompts[0]!)).toBe(false);
    expect(playing(s).index).toBe(0);
  });

  test("skip after misses locks the prompt at zero points", () => {
    let s = attempt(attempt(start(seed, slugs, 0), "a", miss, 1), "b", miss, 2);
    s = skip(s);
    const p = playing(s).prompts[0]!;
    expect(p.skipped).toBe(true);
    expect(p.attempts).toHaveLength(2);
    expect(promptTier(p)).toBe(0);
    expect(playing(next(s, 3)).index).toBe(1);
  });

  test("a hit locks the prompt: later tries and skips are ignored", () => {
    const s = attempt(start(seed, slugs, 0), "python", hit(3), 1);
    expect(attempt(s, "again", hit(4), 2)).toBe(s);
    expect(attempt(s, "again", miss, 2)).toBe(s);
    expect(skip(s)).toBe(s);
    expect(promptTier(playing(s).prompts[0]!)).toBe(3);
  });

  test("moves on only after the player continues", () => {
    const s = attempt(start(seed, slugs, 0), "python", hit(2), 1);
    expect(playing(s).index).toBe(0);
    expect(playing(next(s, 2)).index).toBe(1);
  });

  test("actions outside playing are ignored", () => {
    expect(attempt(idle, "x", hit(4), 0)).toBe(idle);
    expect(skip(idle)).toBe(idle);
    expect(next(idle, 0)).toBe(idle);
    let s: Game = start(seed, slugs, 0);
    for (let i = 0; i < 7; i++) s = next(attempt(s, "x", hit(4), i), i);
    expect(s.phase).toBe("finished");
    expect(attempt(s, "x", hit(4), 9)).toBe(s);
    expect(skip(s)).toBe(s);
    expect(next(s, 9)).toBe(s);
    expect(totalPoints((s as Finished).prompts)).toBe(105);
  });
});

describe("time limit", () => {
  const seed = parseSeed("AAAAAA")!;
  const slugs = ["a", "b", "c", "d", "e", "f", "g"];

  test("the first prompt opens at the start time and the next one opens when reached", () => {
    let g: Game = start(seed, slugs, 1000);
    expect((g as Playing).prompts[0]!.openedAt).toBe(1000);
    expect((g as Playing).prompts[1]!.openedAt).toBeUndefined();
    g = next(skip(g), 5000);
    expect((g as Playing).prompts[1]!.openedAt).toBe(5000);
  });

  test("remainingMs counts down from the limit and stops at zero", () => {
    const p = (start(seed, slugs, 1000) as Playing).prompts[0]!;
    expect(remainingMs(p, 1000)).toBe(TIME_LIMIT_MS);
    expect(remainingMs(p, 1000 + 10_000)).toBe(TIME_LIMIT_MS - 10_000);
    expect(remainingMs(p, 1000 + TIME_LIMIT_MS + 5)).toBe(0);
    expect(remainingMs({ slug: "x", attempts: [], skipped: false }, 1)).toBe(
      TIME_LIMIT_MS,
    );
  });

  test("time up locks the prompt for no points and later tries are ignored", () => {
    let g = timeUp(start(seed, slugs, 0));
    const p = (g as Playing).prompts[0]!;
    expect(p.timedOut).toBe(true);
    expect(isLocked(p)).toBe(true);
    expect(promptTier(p)).toBe(0);
    g = attempt(g, "Python", { kind: "hit", tier: 1, canonical: "Python" }, 1);
    expect((g as Playing).prompts[0]!.attempts).toHaveLength(0);
    expect(next(g, 2)).toMatchObject({ index: 1 });
  });

  test("time up does nothing once the prompt is locked", () => {
    const g = attempt(
      start(seed, slugs, 0),
      "Python",
      { kind: "hit", tier: 1, canonical: "Python" },
      1,
    );
    expect(timeUp(g)).toBe(g);
  });

  test("openCurrent starts a missing clock and leaves a running one alone", () => {
    const base = start(seed, slugs, 0) as Playing;
    const old: Playing = {
      ...base,
      prompts: base.prompts.map(({ slug, attempts, skipped }) => ({
        slug,
        attempts,
        skipped,
      })),
    };
    expect((openCurrent(old, 77) as Playing).prompts[0]!.openedAt).toBe(77);
    expect(openCurrent(base, 77)).toBe(base);
  });
});
