import { describe, expect, test } from "bun:test";
import { buildAnswerIndex, type QuestionFile } from "../src/lib/questions";
import { normalize } from "../src/lib/normalize";
import { maxDistance, osaDistance, suggest, type AnswerEntry } from "../src/lib/suggest";

const chars = (s: string) => [...s];
const entry = (canonical: string, tier: 1 | 2 | 3 | 4 = 1): AnswerEntry => ({ key: normalize(canonical), canonical, tier });

describe("osaDistance", () => {
  test("counts substitutions, insertions, deletions and adjacent transpositions as one", () => {
    expect(osaDistance(chars("python"), chars("python"), 3)).toBe(0);
    expect(osaDistance(chars("pyhton"), chars("python"), 3)).toBe(1);
    expect(osaDistance(chars("pythn"), chars("python"), 3)).toBe(1);
    expect(osaDistance(chars("pythonn"), chars("python"), 3)).toBe(1);
    expect(osaDistance(chars("pxthon"), chars("python"), 3)).toBe(1);
  });
  test("is the restricted variant: an edit never touches a transposed pair twice", () => {
    expect(osaDistance(chars("ca"), chars("abc"), 3)).toBe(3);
  });
  test("reports cap + 1 once the distance must exceed the cap", () => {
    expect(osaDistance(chars("abcdef"), chars("uvwxyz"), 2)).toBe(3);
    expect(osaDistance(chars("a"), chars("abcdef"), 2)).toBe(3);
  });
});

describe("maxDistance", () => {
  test("thresholds by normalized length", () => {
    const table: [number, number][] = [[0, 0], [3, 0], [4, 1], [6, 1], [7, 2], [10, 2], [11, 3], [30, 3]];
    for (const [n, d] of table) expect(maxDistance(n)).toBe(d);
  });
});

describe("suggest", () => {
  const entries = ["Python", "Pylons", "Pyramid", "Ruby", "Rust", "Go", "C++", "Kotlin", "Clojure"].map((a) => entry(a));

  test("fixes a typo, a transposition and a doubled letter", () => {
    expect(suggest("pyhton", entries)).toEqual(["Python"]);
    expect(suggest("pythno", entries)).toEqual(["Python"]);
    expect(suggest("Pythonn", entries)).toEqual(["Python"]);
  });
  test("returns nothing for empty, punctuation-only and very short input", () => {
    for (const input of ["", "   ", "!!!", "Rus", "gp"]) expect(suggest(input, entries)).toEqual([]);
  });
  test("allows more edits for longer input", () => {
    expect(suggest("kotln", entries)).toEqual(["Kotlin"]);
    expect(suggest("clojre", entries)).toEqual(["Clojure"]);
    expect(suggest("pythoon3", entries)).toEqual(["Python"]);
    expect(suggest("rubi", entries)).toEqual(["Ruby"]);
    expect(suggest("klotln", entries)).toEqual([]);
    expect(suggest("rbuyyy", entries)).toEqual([]);
  });
  test("orders by distance, then more common tier, then alphabetical", () => {
    const pool = [entry("bata", 3), entry("bota", 1), entry("bita", 1), entry("beta", 2), entry("bat", 1), entry("batt", 4)];
    expect(suggest("bxta", pool)).toEqual(["bita", "bota", "beta"]);
    expect(suggest("bata", pool)).toEqual(["bata", "bat", "bita"]);
  });
  test("matches on normalized keys and shows the stored spelling", () => {
    expect(suggest("c ++ +", [entry("C++")])).toEqual(["C++"]);
    expect(suggest("f#x", [entry("F#")])).toEqual([]);
    expect(suggest("Ｐｙｔｈｏ", [entry("Python")])).toEqual(["Python"]);
  });
  test("stays fast over thousands of candidates", () => {
    const many = Array.from({ length: 3000 }, (_, i) => entry(`answe${i}`));
    const t0 = performance.now();
    for (let i = 0; i < 20; i++) suggest("answerz", many);
    expect(performance.now() - t0).toBeLessThan(1500);
  });
  test("works on a built index", () => {
    const q: QuestionFile = { question: "q", shallows: ["Python"], reef: ["Pytho"], deep: [], abyss: [] };
    expect(suggest("pythonn", buildAnswerIndex(q).values())).toEqual(["Python", "Pytho"]);
  });
});
