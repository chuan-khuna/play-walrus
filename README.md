# Walrus

The daily trivia game for developers. Seven prompts. Rarer answers score more.

Each prompt asks you to name something (a monitoring tool, a language, a protocol…). Common answers score little; rare ones score more. Your total decides your rank, from Intern to Principal Engineer. No account needed. The same seed gives the same game, so you can share a link and compare.

## Inspiration

Walrus is inspired by [Zebra](https://www.playzebra.io/) (playzebra.io), a game where rarer answers earn more points. Walrus applies the idea to developer topics.

## Run it

Requires [bun](https://bun.sh).

```sh
bun install
bun run dev        # http://localhost:3000
```

Other scripts:

```sh
bun run build      # production build
bun run start      # serve the production build
bun run test       # run tests
bun run typecheck  # tsc --noEmit
bun run validate   # validate the question data
```

## Project layout

- `app/` Next.js app and global styles
- `src/` game components and logic (`src/lib/questions.ts` builds each game from a seed)
- `data/` the tiered question and answer data
- `docs/documents/` design documents, starting at `INDEX.md`
