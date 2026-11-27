import { describe, expect, test } from "bun:test";
import { attempt, next, start, type Finished, type Game, type Playing } from "../src/lib/game";
import { parseSeed } from "../src/lib/seed";
import {
  MAX_FINISHED,
  STORAGE_KEY,
  clearGames,
  findUnfinished,
  loadGames,
  saveGame,
  type KV,
} from "../src/lib/storage";

const slugs = ["a", "b", "c", "d", "e", "f", "g"];
const seedOf = (s: string) => parseSeed(s)!;

function fakeStorage(initial: Record<string, string> = {}): KV & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const finishedGame = (seed: string, startedAt: number): Finished => {
  let g: Game = start(seedOf(seed), slugs, startedAt);
  for (let i = 0; i < 7; i++) {
    g = attempt(g, "pyhton", { kind: "miss" }, startedAt + i);
    g = next(attempt(g, "Python", { kind: "hit", tier: 1, canonical: "Python" }, startedAt + i), startedAt + 1000 + i);
  }
  return g as Finished;
};

const midGame = (seed: string, startedAt: number): Playing => {
  let g: Game = start(seedOf(seed), slugs, startedAt);
  g = next(attempt(g, "x", { kind: "hit", tier: 4, canonical: "X" }, startedAt), startedAt);
  g = attempt(g, "nope", { kind: "miss" }, startedAt);
  return g as Playing;
};

describe("storage", () => {
  test("round-trips finished and unfinished games, newest first", () => {
    const kv = fakeStorage();
    const old = finishedGame("AAAAAA", 1000);
    const mid = midGame("BBBBBB", 5_000_000);
    saveGame(kv, old);
    saveGame(kv, mid);
    expect(loadGames(kv)).toEqual([mid, old]);
    expect(findUnfinished(kv, seedOf("BBBBBB"))).toEqual(mid);
    expect(findUnfinished(kv, seedOf("AAAAAA"))).toBeNull();
  });

  test("saves points and animal in the record", () => {
    const kv = fakeStorage();
    saveGame(kv, finishedGame("AAAAAA", 1000));
    const raw = JSON.parse(kv.data.get(STORAGE_KEY)!);
    expect(raw.version).toBe(1);
    expect(raw.games[0]).toMatchObject({ seed: "AAAAAA", startedAt: 1000, points: 7, animal: "worm" });
    expect(raw.games[0].finishedAt).toBeGreaterThan(1000);
  });

  test("saving the same game again replaces it, and finishing replaces the unfinished copy", () => {
    const kv = fakeStorage();
    const g = midGame("BBBBBB", 10);
    saveGame(kv, g);
    saveGame(kv, g);
    expect(loadGames(kv)).toHaveLength(1);
    saveGame(kv, finishedGame("BBBBBB", 10));
    const games = loadGames(kv);
    expect(games).toHaveLength(1);
    expect(games[0]!.phase).toBe("finished");
  });

  test("keeps the newest 50 finished games", () => {
    const kv = fakeStorage();
    for (let i = 0; i < MAX_FINISHED + 5; i++) saveGame(kv, finishedGame("AAAAAA", 1000 + i * 10_000));
    const games = loadGames(kv);
    expect(games).toHaveLength(MAX_FINISHED);
    expect(games.at(-1)!.startedAt).toBe(1000 + 5 * 10_000);
  });

  test("only the newest unfinished game per seed survives", () => {
    const kv = fakeStorage();
    saveGame(kv, midGame("BBBBBB", 100));
    saveGame(kv, midGame("BBBBBB", 200));
    const games = loadGames(kv);
    expect(games).toHaveLength(1);
    expect(games[0]!.startedAt).toBe(200);
  });

  test("ignores missing, corrupt, wrong-version and malformed data without throwing", () => {
    const good = JSON.parse(JSON.stringify({ version: 1, games: [] }));
    expect(loadGames(fakeStorage())).toEqual([]);
    expect(loadGames(fakeStorage({ [STORAGE_KEY]: "{not json" }))).toEqual([]);
    expect(loadGames(fakeStorage({ [STORAGE_KEY]: JSON.stringify({ ...good, version: 2 }) }))).toEqual([]);
    expect(loadGames(fakeStorage({ [STORAGE_KEY]: JSON.stringify({ version: 1, games: "nope" }) }))).toEqual([]);
    expect(loadGames(fakeStorage({ [STORAGE_KEY]: "null" }))).toEqual([]);
    expect(loadGames(fakeStorage({ [STORAGE_KEY]: "[]" }))).toEqual([]);
  });

  test("drops only the bad records and keeps the good ones", () => {
    const kv = fakeStorage();
    saveGame(kv, finishedGame("AAAAAA", 1000));
    const raw = JSON.parse(kv.data.get(STORAGE_KEY)!);
    const good = raw.games[0];
    const bad = [
      { ...good, seed: "aaaaaa" },
      { ...good, seed: "ZZZZZZZ" },
      { ...good, startedAt: "yesterday" },
      { ...good, prompts: good.prompts.slice(1) },
      { ...good, prompts: good.prompts.map((p: object) => ({ ...p, attempts: [{ outcome: "hit", text: "x", at: 1, tier: 9, canonical: "x" }] })) },
      { ...good, prompts: good.prompts.map((p: object) => ({ ...p, attempts: [{ outcome: "maybe", text: "x", at: 1 }] })) },
      { ...good, prompts: good.prompts.map((p: { attempts: object[] }) => ({ ...p, attempts: [...p.attempts, ...p.attempts] })) },
      { ...good, finishedAt: null, index: 7 },
      { ...good, finishedAt: null, index: 3.5 },
      { ...good, prompts: good.prompts.map((p: object, i: number) => (i === 0 ? { ...p, attempts: [], skipped: false } : p)) },
      null,
      42,
    ];
    kv.data.set(STORAGE_KEY, JSON.stringify({ version: 1, games: [...bad, good] }));
    const games = loadGames(kv);
    expect(games).toHaveLength(1);
    expect<string>(games[0]!.seed).toBe("AAAAAA");
  });

  test("never throws when storage is missing or broken", () => {
    const broken: KV = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    };
    const g = finishedGame("AAAAAA", 1);
    for (const kv of [null, broken]) {
      expect(() => saveGame(kv, g)).not.toThrow();
      expect(loadGames(kv)).toEqual([]);
      expect(findUnfinished(kv, g.seed)).toBeNull();
      expect(() => clearGames(kv)).not.toThrow();
    }
  });

  test("clear removes everything", () => {
    const kv = fakeStorage();
    saveGame(kv, finishedGame("AAAAAA", 1));
    clearGames(kv);
    expect(loadGames(kv)).toEqual([]);
    expect(kv.data.size).toBe(0);
  });
});
