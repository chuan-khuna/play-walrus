import { xmur3 } from "./rng";

export type Seed = string & { readonly __brand: "Seed" };

export const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const SEED_LENGTH = 6;

const CONFUSABLE: Record<string, string> = { O: "0", I: "1", L: "1" };

/** Returns the canonical seed, or null when the input is not a valid seed. */
export function parseSeed(input: unknown): Seed | null {
  if (typeof input !== "string") return null;
  const seed = [...input.trim().toUpperCase()]
    .map((c) => CONFUSABLE[c] ?? c)
    .join("");
  if (seed.length !== SEED_LENGTH) return null;
  for (const c of seed) if (!ALPHABET.includes(c)) return null;
  return seed as Seed;
}

function encode(bits30: number): Seed {
  let out = "";
  for (let i = 0; i < SEED_LENGTH; i++) {
    out = ALPHABET[bits30 & 31] + out;
    bits30 >>>= 5;
  }
  return out as Seed;
}

/** `date` is a UTC calendar date, `YYYY-MM-DD`. */
export function dailySeed(date: string): Seed {
  return encode(xmur3(`walrus-daily:${date}`)() >>> 2);
}

export function utcDate(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function randomSeed(random: () => number = Math.random): Seed {
  let out = "";
  for (let i = 0; i < SEED_LENGTH; i++)
    out += ALPHABET[Math.floor(random() * 32)];
  return out as Seed;
}

export const gameHref = (seed: Seed): string => `/?seed=${seed}`;
