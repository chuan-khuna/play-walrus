import { expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

function run(question, tiers) {
  const dir = mkdtempSync(join(tmpdir(), "walrus-"));
  mkdirSync(join(dir, "questions"));
  writeFileSync(join(dir, "questions.json"), JSON.stringify([{ slug: "q", question: "Name q" }]));
  writeFileSync(join(dir, "questions", "q.json"), JSON.stringify({ question, ...tiers }));
  const p = Bun.spawnSync(["bun", "scripts/validate.ts", dir]);
  return { code: p.exitCode, err: p.stderr.toString() };
}

const fill = (prefix, n) => Array.from({ length: n }, (_, i) => `${prefix}${i}`);
const good = { shallows: fill("a", 100), reef: fill("b", 100), deep: fill("c", 100), abyss: fill("d", 100) };

test("flags the real problems in a question file", () => {
  const bad = run("Wrong", { ...good, reef: [...fill("b", 99), " A0"], deep: [...fill("c", 99), ""] });
  expect(bad.code).toBe(1);
  expect(bad.err).toContain("does not match index");
  expect(bad.err).toContain("duplicates an entry in shallows");
  expect(bad.err).toContain("surrounding whitespace");
  expect(bad.err).toContain("empty or non-string");
  expect(bad.err).toContain("1 questions, need at least 100");
});

test("a short tier is reported", () => {
  expect(run("Name q", { ...good, abyss: fill("d", 5) }).err).toContain("abyss has 5 answers");
});
