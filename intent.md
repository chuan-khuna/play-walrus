# Intent

## The original: Zebra (https://www.playzebra.io/)

Source: the site's landing page only (short page; `/faq` not read).

- A free daily medical trivia game for doctors and medical students, billed as "Medical Krillion: the daily game for doctors". Modeled on the word game Krillion.
- Each day has 7 prompts, identical for every player (e.g. "Name a cause of atrial fibrillation").
- Any correct answer scores. Rarer correct answers earn more "carrots".
- Carrots are spent on an animal, progressing from a mule up to a zebra.
- Results can be shared to a group chat.
- No download and no account. Free.
- The name is a nod to the medical saying "when you hear hoofbeats, think horses, not zebras", i.e. the zebra is the rare diagnosis.

Unknown: platform details, company, privacy policy, how rarity is computed, exact scoring.

## What we want to build: Walrus

The same game, for Python programmers.

- Name: **Walrus**, after the `:=` walrus operator. An obscure feature that Python devs recognize, and an animal like Zebra, so the progression mechanic carries over.
- Daily game: 7 prompts per day, the same for every player (e.g. "Name a falsy value in Python", "Name a dunder method").
- Any correct answer scores. Rarer correct answers earn more points (the equivalent of carrots).
- Points are spent on an animal that progresses worm → garter snake → boa → python → walrus. The joke is that the final form is not a snake.
- Shareable results for group chats.
- No download and no account. Free.
- Audience: Python programmers. Narrower than "all developers", but the prompts can go deeper and rare answers are easier to define.

Open questions:
- How rarity is computed (share of players who gave each answer?) and how answers are normalized and matched.
- Where prompts and accepted answers come from (hand-written vs. generated), and how an answer gets judged correct.
- Stack and hosting (not decided).
- Whether to broaden later (e.g. a general "Yak" for all developers, with Walrus as a language mode).

## Design direction

Inspiration: Zed (https://zed.dev/), pushed toward neobrutalism and a game feel.
Reference screenshot: `.scratch/zed-ref/zed-home.png` (captured 2026-11-27, landing page only).

### What we take from Zed

- Pale, warm off-white page with a faint grid/dotted texture and visible hairline guide lines and corner crosshairs, like a blueprint.
- Editorial italic serif for headlines (Zed uses an italic serif, plus IBM Plex Serif for section titles), set against a monospace body (IBM Plex Mono-like, tight and technical).
- Boxy, flat layout: full-width bands divided by 1px lines, a narrow centered column, cards with hard rectangular edges.
- Keyboard-shortcut chips on buttons (e.g. `Download [Z]`). For Walrus these become real shortcuts such as `Submit [Enter]` and `Share [S]`.
- Product shown as a literal window: title bar, traffic-light dots, file tab. For Walrus the game is a fake editor/REPL window, and prompts read like code (`>>> Name a falsy value in Python`).
- A quiet, dry, confident tone.

### What we change (neobrutalism, game-ish)

- Thick 2-3px black borders and hard offset shadows (no blur), e.g. `box-shadow: 4px 4px 0 #000`. Buttons press down by moving into their shadow.
- Flat saturated accents on the cream background: one per animal stage (worm pink, garter green, boa orange, python blue, walrus yellow). Zed's accent colors stay muted; ours do not.
- Zed's thin hairlines become the heavy outlines; the grid texture stays as a subtle background.
- Slightly tilted stickers and badges, chunky type for scores and the animal name.
- Game feedback: a progress bar of 7 prompts, points that count up, a rarity tag per answer ("1 in 40 players"), and the animal evolving with a small bounce. Keep animation short and snappy, and respect `prefers-reduced-motion`.
- The shareable result is a compact emoji grid of the 7 prompts plus the animal reached, designed to read well in a chat.

### Type and colour (starting point, not final)

- Display: italic serif (IBM Plex Serif Italic or similar). Body and UI: IBM Plex Mono. Both are open-licensed.
- Write colours in `oklch()`, matching the project docs convention.
- Light theme first. A dark "terminal" theme is a later option.

### Open design questions

- Pixel-art or flat vector for the five animals.
- Whether prompts show as code in a fake editor, or as plain cards with a monospace accent.
- Sound and haptics on a rare answer.
- Mobile layout: the game is likely used on a phone in a group chat, so design that size first.
