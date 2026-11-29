import { describe, expect, test } from "bun:test";
import { normalize } from "../src/lib/normalize";
import { ALPHABET, dailySeed, parseSeed, randomSeed } from "../src/lib/seed";
import {
  buildAnswerIndex,
  checkAnswer,
  pickQuestions,
  rarerAnswers,
  tierOf,
} from "../src/lib/questions";
import { MAX_POINTS, STAGES, TIER_POINTS, stageFor } from "../src/lib/scoring";
import { badInput, parseInput, parseSlugs } from "../src/lib/api";
import { shareText } from "../src/lib/share";
import type { PromptRecord } from "../src/lib/game";
import fixtureIndex from "./fixtures/questions.json";
import alpha from "./fixtures/questions/alpha.json";

const slugs = fixtureIndex.map((q) => q.slug);

describe("seed", () => {
  test("parses case-insensitively and maps O, I, L", () => {
    expect<string | null>(parseSeed("abc123")).toBe("ABC123");
    expect<string | null>(parseSeed("OIL0I1")).toBe("011011");
    expect<string | null>(parseSeed(" k7m2xq ")).toBe("K7M2XQ");
  });
  test("rejects bad length and characters", () => {
    for (const bad of [
      "",
      "ABC12",
      "ABC1234",
      "ABC12U",
      "ABC12!",
      null,
      undefined,
      5,
    ]) {
      expect(parseSeed(bad)).toBeNull();
    }
  });
  test("daily seed is stable per date and differs across dates", () => {
    expect(dailySeed("2026-11-27")).toBe(dailySeed("2026-11-27"));
    expect(dailySeed("2026-11-27")).not.toBe(dailySeed("2026-11-28"));
    expect(parseSeed(dailySeed("2026-11-27"))).toBe(dailySeed("2026-11-27"));
  });
  test("daily seed golden", () => {
    expect<string>(dailySeed("2026-11-27")).toBe("BQC9KV");
  });
  test("random seeds are valid", () => {
    for (let i = 0; i < 50; i++) expect(parseSeed(randomSeed())).not.toBeNull();
    expect(ALPHABET).toHaveLength(32);
  });
});

describe("pickQuestions", () => {
  test("golden: fixed seed and slugs give a fixed order", () => {
    expect(pickQuestions("ABC123", slugs)).toEqual([
      "echo",
      "charlie",
      "alpha",
      "golf",
      "foxtrot",
      "delta",
      "hotel",
    ]);
  });
  test("ignores input order, never repeats, honours count", () => {
    const a = pickQuestions("K7M2XQ", slugs);
    expect(pickQuestions("K7M2XQ", [...slugs].reverse())).toEqual(a);
    expect(new Set(a).size).toBe(7);
    expect(pickQuestions("K7M2XQ", slugs, 3)).toEqual(a.slice(0, 3));
  });
  test("different seeds give different games", () => {
    expect(pickQuestions("AAAAAA", slugs)).not.toEqual(
      pickQuestions("BBBBBB", slugs),
    );
  });
  test("too few questions throws", () => {
    expect(() => pickQuestions("AAAAAA", slugs.slice(0, 3))).toThrow();
  });
});

describe("answers", () => {
  test("normalize keeps letters, digits, + and #", () => {
    expect(normalize(" C++ ")).toBe("c++");
    expect(normalize("F#")).toBe("f#");
    expect(normalize("Brainf*ck")).toBe("brainfck");
    expect(normalize("ＰＹＴＨＯＮ")).toBe("python");
    expect(normalize("__init__")).toBe("init");
  });
  test("index maps spelling variants to a tier, misses to 0", () => {
    const index = buildAnswerIndex(alpha);
    expect(tierOf(index, "python")).toBe(1);
    expect(tierOf(index, "  C ++")).toBe(2);
    expect(tierOf(index, "zig")).toBe(4);
    expect(tierOf(index, "cobol")).toBe(0);
  });
  test("a hit carries the stored spelling, a miss carries suggestions", () => {
    const index = buildAnswerIndex(alpha);
    expect(checkAnswer(index, "  c ++")).toEqual({
      kind: "hit",
      tier: 2,
      canonical: "C++",
    });
    expect(checkAnswer(index, "pyhton")).toEqual({
      kind: "miss",
      suggestions: ["Python"],
    });
    expect(checkAnswer(index, "cobol")).toEqual({
      kind: "miss",
      suggestions: [],
    });
  });
  test("rarer answers come only from rarer tiers and replay identically", () => {
    const a = rarerAnswers("ABC123", "alpha", alpha, 2);
    expect(a).toHaveLength(3);
    for (const r of a) expect(r.tier).toBeGreaterThan(2);
    expect(rarerAnswers("ABC123", "alpha", alpha, 2)).toEqual(a);
    expect(rarerAnswers("ABC123", "alpha", alpha, 4)).toEqual([]);
  });
  test("rarer answers are capped by what exists", () => {
    expect(
      rarerAnswers(
        "ABC123",
        "alpha",
        { ...alpha, deep: [], abyss: ["Zig"] },
        2,
      ),
    ).toHaveLength(1);
  });
});

describe("api boundary", () => {
  test("input must be a string of at most 100 characters", () => {
    expect(parseInput("python")).toBe("python");
    expect(parseInput("x".repeat(100))).not.toBeNull();
    for (const bad of ["x".repeat(101), 5, null, undefined, {}, ["a"]])
      expect(parseInput(bad)).toBeNull();
    expect(badInput.reason).toBe("bad-input");
  });
  test("slugs must be 1 to 7 distinct known prompts", () => {
    const known = new Set(slugs);
    expect(parseSlugs(["alpha", "bravo"], known)).toEqual(["alpha", "bravo"]);
    const eight = [...slugs, "alpha"].slice(0, 8);
    for (const bad of [
      [],
      ["nope"],
      ["alpha", "alpha"],
      eight,
      "alpha",
      null,
      [1],
    ]) {
      expect(parseSlugs(bad, known)).toBeNull();
    }
  });
});

describe("scoring", () => {
  test("table and max", () => {
    expect(TIER_POINTS).toEqual({ 0: 0, 1: 1, 2: 3, 3: 7, 4: 15 });
    expect(MAX_POINTS).toBe(105);
  });
  test("stage thresholds", () => {
    const expected = [
      [0, "Intern"],
      [9, "Intern"],
      [10, "Junior Developer"],
      [29, "Junior Developer"],
      [30, "Mid-level Developer"],
      [54, "Mid-level Developer"],
      [55, "Senior Developer"],
      [79, "Senior Developer"],
      [80, "Principal Engineer"],
      [105, "Principal Engineer"],
    ] as const;
    for (const [p, name] of expected) expect(stageFor(p).name).toBe(name);
    expect(STAGES.map((s) => s.minPoints)).toEqual([0, 10, 30, 55, 80]);
  });
});

describe("share", () => {
  const hit = (tier: 1 | 2 | 3 | 4): PromptRecord => ({
    slug: "x",
    skipped: false,
    attempts: [{ outcome: "hit", text: "x", at: 0, tier, canonical: "SECRET" }],
  });
  const miss: PromptRecord = {
    slug: "x",
    skipped: false,
    attempts: [{ outcome: "miss", text: "x", at: 0 }],
  };

  test("formats squares, points, rank, seed and url, with no answers", () => {
    const prompts = [miss, hit(1), hit(2), hit(3), hit(4), miss, hit(1)];
    const text = shareText("ABC123", prompts, "https://x.test/?seed=ABC123");
    const lines = text.split("\n");
    expect(lines[1]).toBe("⬜🟩🟦🟪🟨⬜🟩");
    expect(lines[2]).toContain("27/105");
    expect(lines[2]).toContain("Junior Developer");
    expect(lines.at(-2)).toBe("Seed ABC123");
    expect(lines.at(-1)).toBe("https://x.test/?seed=ABC123");
    expect(text).not.toContain("SECRET");
  });
});
