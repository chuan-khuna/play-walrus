import {
  isLocked,
  totalPoints,
  type Attempt,
  type Finished,
  type Playing,
  type PromptRecord,
} from "./game";
import { PROMPT_COUNT, TIERS, stageFor, type Tier } from "./scoring";
import { parseSeed, type Seed } from "./seed";

export interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type SavedGame = Playing | Finished;

export const STORAGE_KEY = "walrus:v1";
export const VERSION = 1;
export const MAX_FINISHED = 50;
export const MAX_UNFINISHED = 10;

/** localStorage throws on access when storage is blocked, so a failure here means "no storage". */
export function browserStorage(): KV | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isTime = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);
const isTier = (v: unknown): v is Tier => TIERS.includes(v as Tier);

function parseAttempt(v: unknown): Attempt | null {
  if (!isRecord(v) || typeof v.text !== "string" || !isTime(v.at)) return null;
  if (v.outcome === "miss") return { outcome: "miss", text: v.text, at: v.at };
  if (
    v.outcome === "hit" &&
    isTier(v.tier) &&
    typeof v.canonical === "string"
  ) {
    return {
      outcome: "hit",
      text: v.text,
      at: v.at,
      tier: v.tier,
      canonical: v.canonical,
    };
  }
  return null;
}

function parsePrompt(v: unknown): PromptRecord | null {
  if (
    !isRecord(v) ||
    typeof v.slug !== "string" ||
    typeof v.skipped !== "boolean" ||
    !Array.isArray(v.attempts)
  )
    return null;
  const attempts = v.attempts.map(parseAttempt);
  if (attempts.some((a) => a === null)) return null;
  const list = attempts as Attempt[];
  // A hit locks the prompt, so a hit can only ever be the last attempt.
  if (list.slice(0, -1).some((a) => a.outcome === "hit")) return null;
  if (v.openedAt !== undefined && !isTime(v.openedAt)) return null;
  if (v.timedOut !== undefined && typeof v.timedOut !== "boolean") return null;
  return {
    slug: v.slug,
    attempts: list,
    skipped: v.skipped,
    ...(v.openedAt !== undefined ? { openedAt: v.openedAt } : {}),
    ...(v.timedOut ? { timedOut: true } : {}),
  };
}

function parseGame(v: unknown): SavedGame | null {
  if (!isRecord(v)) return null;
  const seed = parseSeed(v.seed);
  if (
    seed === null ||
    seed !== v.seed ||
    !isTime(v.startedAt) ||
    !Array.isArray(v.prompts)
  )
    return null;
  if (v.prompts.length !== PROMPT_COUNT) return null;
  const parsed = v.prompts.map(parsePrompt);
  if (parsed.some((p) => p === null)) return null;
  const prompts = parsed as PromptRecord[];
  if (isTime(v.finishedAt)) {
    if (!prompts.every(isLocked)) return null;
    return {
      phase: "finished",
      seed,
      startedAt: v.startedAt,
      finishedAt: v.finishedAt,
      prompts,
    };
  }
  const index = v.index;
  if (
    v.finishedAt !== null ||
    typeof index !== "number" ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= PROMPT_COUNT
  )
    return null;
  if (!prompts.slice(0, index).every(isLocked)) return null;
  return { phase: "playing", seed, startedAt: v.startedAt, index, prompts };
}

function serialize(game: SavedGame) {
  const points = totalPoints(game.prompts);
  return {
    seed: game.seed,
    startedAt: game.startedAt,
    finishedAt: game.phase === "finished" ? game.finishedAt : null,
    index: game.phase === "playing" ? game.index : PROMPT_COUNT - 1,
    prompts: game.prompts,
    points,
    animal: stageFor(points).name,
  };
}

const sortKey = (g: SavedGame) =>
  g.phase === "finished" ? g.finishedAt : g.startedAt;

/** Newest first. Anything unreadable, malformed or from another version is dropped. */
export function loadGames(kv: KV | null): SavedGame[] {
  if (!kv) return [];
  try {
    const raw = kv.getItem(STORAGE_KEY);
    if (raw === null) return [];
    const data: unknown = JSON.parse(raw);
    if (
      !isRecord(data) ||
      data.version !== VERSION ||
      !Array.isArray(data.games)
    )
      return [];
    const games = data.games
      .map(parseGame)
      .filter((g): g is SavedGame => g !== null);
    return games.sort((a, b) => sortKey(b) - sortKey(a));
  } catch {
    return [];
  }
}

function write(kv: KV, games: SavedGame[]): void {
  kv.setItem(
    STORAGE_KEY,
    JSON.stringify({ version: VERSION, games: games.map(serialize) }),
  );
}

/** Upserts by seed and start time, then keeps the newest 50 finished games and 10 unfinished ones. */
export function saveGame(kv: KV | null, game: SavedGame): void {
  if (!kv) return;
  try {
    const others = loadGames(kv).filter(
      (g) => !(g.seed === game.seed && g.startedAt === game.startedAt),
    );
    const all = [game, ...others].sort((a, b) => sortKey(b) - sortKey(a));
    const seenOpenSeeds = new Set<string>();
    let finished = 0;
    let unfinished = 0;
    const kept = all.filter((g) => {
      if (g.phase === "finished") return ++finished <= MAX_FINISHED;
      if (seenOpenSeeds.has(g.seed)) return false;
      seenOpenSeeds.add(g.seed);
      return ++unfinished <= MAX_UNFINISHED;
    });
    write(kv, kept);
  } catch {
    return;
  }
}

export function findUnfinished(kv: KV | null, seed: Seed): Playing | null {
  const game = loadGames(kv).find(
    (g): g is Playing => g.phase === "playing" && g.seed === seed,
  );
  return game ?? null;
}

export function clearGames(kv: KV | null): void {
  if (!kv) return;
  try {
    kv.removeItem(STORAGE_KEY);
  } catch {
    return;
  }
}
