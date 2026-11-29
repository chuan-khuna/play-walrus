# Walrus game design

A Next.js App Router app in TypeScript. Domain logic is pure modules in `src/lib/`. The server holds the answers. The browser holds the game state and the saved games.

## Layout

- `app/page.tsx` is the play page. It reads `?seed=`, falls back to today's seed, and renders `SeedBar` and `Game`. The URL stays `/?seed=ABC123`.
- `app/history/page.tsx` lists saved games.
- `app/actions.ts` holds the Server Actions `checkAnswer` and `revealGame`.
- `src/server/questions.ts` reads `data/` lazily and caches each question's answer index in module memory.
- `src/lib/` is pure: `normalize`, `rng`, `seed`, `questions`, `suggest`, `scoring`, `game`, `share`, `storage`, `api`.
- `src/components/` holds the client components: grouped by feature: `ui/` (Button), `seed/` (SeedBar), `game/` (Game, Score, AnswerInput, Feedback), `reveal/` (Reveal) and `history/` (History).
- `scripts/validate.ts` checks the data and shares `normalize` with the game.

## Data

- `data/questions.json` is an array of `{ slug, question }`. It is the only data file the browser receives, as page props.
- `data/questions/<slug>.json` is `{ question, shallows, reef, deep, abyss }`, the four tiers from most common to rarest. Each tier has at least 100 answers. `TIER_KEYS` in `src/lib/scoring.ts` maps tier 1 to 4 onto these keys.
- `bun run validate` checks all of it and exits non-zero with a per-question failure list.

## Answers stay on the server

The question files are not under `public/` and no client module imports them. `next.config.ts` sets `outputFileTracingIncludes` so `data/` ships with a deployment.

- `checkAnswer(slug, input)` returns `{ kind: "hit", tier, canonical }` or `{ kind: "miss", suggestions }`. `canonical` is the stored spelling.
- `revealGame(slugs)` returns the four tier lists for up to 7 prompts. The client calls it once when a game ends.
- Both validate input at the boundary. The slug must be in `questions.json`, and the input must be a string of at most 100 characters. Anything else returns `{ kind: "error", reason }`.

Limit: the server keeps no game state, so it cannot tell whether a game has finished. Anyone who calls `revealGame` directly can read the answers for those prompts. This is accepted.

## Answer matching

`normalize` is NFKC, lowercase, then drop everything except letters, digits, `+` and `#`. So `C ++`, `c++` and `C++` match, and `F#` stays distinct from `F`. `buildAnswerIndex` maps each normalized answer to `{ key, canonical, tier }`. The first spelling wins when two normalize alike. A miss means "not in our list", not "wrong".

## Suggestions

`src/lib/suggest.ts` runs on a miss. It uses Damerau-Levenshtein (optimal string alignment) distance over normalized keys. The threshold depends on the normalized input length `n`.

| n | Largest distance |
| --- | --- |
| 0 to 3 | none, no suggestions |
| 4 to 6 | 1 |
| 7 to 10 | 2 |
| 11 or more | 3 |

It returns at most 3 stored spellings, nearest first, then more common tier, then alphabetical. Candidates whose length differs by more than the threshold are skipped, and each distance stops early once it passes the threshold. A hit locks the prompt, so every earlier try was a miss and no suggestion can repeat a submitted answer.

## Seed

- A seed is 6 characters from `0123456789ABCDEFGHJKMNPQRSTVWXYZ` (Crockford base32). Input is case-insensitive, and `O`, `I`, `L` map to `0`, `1`, `1`. Anything else is rejected (`parseSeed`). The `Seed` type is branded, so only `parseSeed`, `dailySeed` and `randomSeed` produce one.
- The daily seed hashes `walrus-daily:<UTC date>` with xmur3 and keeps 30 bits as 6 characters.
- `pickQuestions(seed, slugs, 7)` sorts slugs alphabetically, seeds mulberry32 from xmur3(seed), and runs a partial Fisher-Yates shuffle. The same seed gives the same 7 prompts in every browser. A golden test pins it. Adding questions to the data changes which game a seed maps to.

## Scoring

Both tables are in `src/lib/scoring.ts`.

| Tier | Points |
| --- | --- |
| miss or skip | 0 |
| 1 shallows | 1 |
| 2 reef | 3 |
| 3 deep | 7 |
| 4 abyss | 15 |

Maximum is 105.

| Rank | From points |
| --- | --- |
| Intern | 0 |
| Junior Developer | 10 |
| Mid-level Developer | 30 |
| Senior Developer | 55 |
| Principal Engineer | 80 |

## Game state and retry

`src/lib/game.ts` is a state machine: `idle`, `playing`, `finished`. A game holds 7 prompt records, each `{ slug, attempts, skipped }`. An attempt is `{ text, at, outcome: "miss" }` or `{ text, at, outcome: "hit", tier, canonical }`.

- A miss costs nothing and does not lock the prompt. The player may try again without limit, or skip.
- A hit scores its tier and locks the prompt. So does a skip. Later tries on a locked prompt are ignored.
- The player moves on with Next. After the 7th prompt it becomes Results.
- Every attempt is recorded, with its timestamp.

The share text (`src/lib/share.ts`) is a header, 7 squares (miss white, tier 1 green, tier 2 blue, tier 3 purple, tier 4 yellow), points, the rank, the seed and the link. It has no answers.

Keys: `Enter` submits and continues, `Tab` on an empty answer skips, `S` shares on the result screen.

## Time limit

Each prompt has 30 seconds (`TIME_LIMIT_MS` in `src/lib/game.ts`). The clock starts when the prompt appears: `start` sets `openedAt` on the first prompt and `next` sets it on the one it moves to. When time runs out, `timeUp` sets `timedOut` on the prompt. A timed-out prompt scores 0 and locks like a skip, so later tries are ignored and the player moves on with Next.

- `openedAt` is saved with the game, so a reload does not restart the clock. A game resumed after its time ran out times out at once.
- The `Timer` component counts down and calls `timeUp` once. It waits while an answer is being checked, so a slow server never costs a hit that was sent in time.
- A game saved before time limits has no `openedAt`. `openCurrent` starts the clock when it is loaded.
- The reveal labels a timed-out prompt "time's up".

## Reveal

After the 7th prompt the result card is followed by one block per prompt, in order. Each block shows the outcome, the player's attempts, and the answers grouped by tier. The first 12 of each tier show by default, and a "Show all" button per tier expands the rest. The player's hit is highlighted and always visible.

## Saved games

`src/lib/storage.ts` is the only code that touches `localStorage`. It is read in effects only, never during server render. Key: `walrus:v1`.

```json
{
  "version": 1,
  "games": [
    {
      "seed": "ABC123",
      "startedAt": 1795800000000,
      "finishedAt": 1795800600000,
      "index": 6,
      "prompts": [
        { "slug": "algorithm", "skipped": false, "attempts": [
          { "outcome": "miss", "text": "pyhton", "at": 1795800010000 },
          { "outcome": "hit", "text": "Python", "at": 1795800020000, "tier": 1, "canonical": "Python" }
        ] }
      ],
      "points": 36,
      "rank": "Mid-level Developer"
    }
  ]
}
```

`finishedAt` is `null` for an unfinished game, and `index` is then the current prompt. `points` and `rank` are written for readability and recomputed on read.

- Reloading `/?seed=ABC123` resumes the unfinished game for that seed. A finished seed starts fresh.
- It keeps the newest 50 finished games, and at most 10 unfinished ones, one per seed.
- Parsing validates every field. Bad records, other versions and corrupt JSON are dropped. Storage errors never throw.
- `/history` lists games, opens one to show its reveal, links to replay the seed, and clears everything after a confirmation.

## Run and test

- `bun install` installs. `bunfig.toml` and `.npmrc` require packages to be 7 days old.
- `bun run dev` starts the dev server at http://localhost:3000.
- `bun run build` then `bun run start` serves the production build. `PORT=3457 bun run start` picks another port.
- `bun test` runs the unit tests against small fixtures in `tests/fixtures/`.
- `bun run typecheck` runs `tsc`.
- `bun run validate` checks `data/`.
