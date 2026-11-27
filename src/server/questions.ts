import { readFile } from "node:fs/promises";
import path from "node:path";
import { buildAnswerIndex, type AnswerIndex, type QuestionFile, type QuestionSummary } from "../lib/questions";

const dataDir = path.join(process.cwd(), "data");

interface Loaded {
  readonly file: QuestionFile;
  readonly index: AnswerIndex;
}

let summaries: Promise<readonly QuestionSummary[]> | undefined;
const loaded = new Map<string, Promise<Loaded>>();

async function readJson<T>(...parts: string[]): Promise<T> {
  return JSON.parse(await readFile(path.join(dataDir, ...parts), "utf8")) as T;
}

/** Slug and prompt text only. This is the one data file that may reach the browser. */
export function listQuestions(): Promise<readonly QuestionSummary[]> {
  summaries ??= readJson<QuestionSummary[]>("questions.json").catch((e) => {
    summaries = undefined;
    throw e;
  });
  return summaries;
}

export async function knownSlugs(): Promise<ReadonlySet<string>> {
  return new Set((await listQuestions()).map((q) => q.slug));
}

/** Callers must pass a slug already checked against `knownSlugs`; it becomes a file name. */
export function loadQuestion(slug: string): Promise<Loaded> {
  let entry = loaded.get(slug);
  if (!entry) {
    entry = readJson<QuestionFile>("questions", `${slug}.json`).then((file) => ({ file, index: buildAnswerIndex(file) }));
    entry.catch(() => loaded.delete(slug));
    loaded.set(slug, entry);
  }
  return entry;
}
