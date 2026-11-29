import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { normalize } from "../src/lib/normalize";

const dataDir = process.argv[2] ?? join(import.meta.dir, "..", "data");
const TIERS = ["shallows", "reef", "deep", "abyss"];
const KEYS = ["question", ...TIERS].sort().join(",");
const MIN_QUESTIONS = 100;
const MIN_ANSWERS = 100;

const failures = new Map<string, string[]>();
const fail = (where: string, msg: string) => {
  if (!failures.has(where)) failures.set(where, []);
  failures.get(where)!.push(msg);
};

async function readJson(path: string): Promise<unknown> {
  return JSON.parse(await Bun.file(path).text());
}

const index = (await readJson(join(dataDir, "questions.json"))) as { slug: string; question: string }[];
if (!Array.isArray(index)) {
  fail("questions.json", "not an array");
} else {
  if (index.length < MIN_QUESTIONS) fail("questions.json", `${index.length} questions, need at least ${MIN_QUESTIONS}`);
  const seen = new Set<string>();
  for (const entry of index) {
    if (seen.has(entry.slug)) fail("questions.json", `duplicate slug ${entry.slug}`);
    seen.add(entry.slug);
  }
  const files = new Set((await readdir(join(dataDir, "questions"))).map((f) => f.replace(/\.json$/, "")));
  for (const slug of files) if (!seen.has(slug)) fail("questions.json", `file ${slug}.json has no index entry`);

  for (const entry of index) {
    const where = entry.slug;
    const file = Bun.file(join(dataDir, "questions", `${entry.slug}.json`));
    if (!(await file.exists())) {
      fail(where, "missing file");
      continue;
    }
    let q: Record<string, unknown>;
    try {
      q = JSON.parse(await file.text());
    } catch (e) {
      fail(where, `invalid JSON: ${(e as Error).message}`);
      continue;
    }
    if (Object.keys(q).sort().join(",") !== KEYS) fail(where, `keys are ${Object.keys(q).join(",")}`);
    if (q.question !== entry.question) fail(where, `question "${q.question}" does not match index "${entry.question}"`);
    const owner = new Map<string, string>();
    for (const tier of TIERS) {
      const list = q[tier];
      if (!Array.isArray(list)) {
        fail(where, `${tier} is not an array`);
        continue;
      }
      if (list.length < MIN_ANSWERS) fail(where, `${tier} has ${list.length} answers, need at least ${MIN_ANSWERS}`);
      for (const a of list) {
        if (typeof a !== "string" || a === "") {
          fail(where, `${tier} has an empty or non-string entry ${JSON.stringify(a)}`);
          continue;
        }
        if (a !== a.trim()) fail(where, `${tier} entry has surrounding whitespace ${JSON.stringify(a)}`);
        const key = normalize(a);
        if (key === "") fail(where, `${tier} entry ${JSON.stringify(a)} normalizes to empty`);
        const prev = owner.get(key);
        if (prev) fail(where, `${JSON.stringify(a)} in ${tier} duplicates an entry in ${prev}`);
        else owner.set(key, tier);
      }
    }
  }
}

for (const [where, msgs] of failures) {
  console.error(`${where}`);
  for (const m of msgs) console.error(`  ${m}`);
}
if (failures.size > 0) {
  console.error(`\n${failures.size} failing, ${[...failures.values()].flat().length} problems`);
  process.exit(1);
}
console.log(`ok: ${index.length} questions`);
