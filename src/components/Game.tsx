"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { checkAnswer } from "../../app/actions";
import { Reveal, tierTag } from "./Reveal";
import {
  attempt,
  hitOf,
  idle,
  isLocked,
  next,
  promptTier,
  skip,
  start,
  totalPoints,
  type Game as GameState,
  type PromptRecord,
} from "@/lib/game";
import { pickQuestions, type QuestionSummary } from "@/lib/questions";
import { MAX_POINTS, PROMPT_COUNT, TIER_POINTS, TIER_SQUARES, stageFor, stageIndex } from "@/lib/scoring";
import { gameHref, randomSeed, type Seed } from "@/lib/seed";
import { shareText } from "@/lib/share";
import { browserStorage, findUnfinished, saveGame } from "@/lib/storage";

type Miss = { readonly text: string; readonly suggestions: readonly string[] };

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function useCountUp(to: number): number {
  const [shown, setShown] = useState(to);
  const from = useRef(to);
  useEffect(() => {
    const begin = from.current;
    if (begin === to) return;
    if (reducedMotion()) {
      from.current = to;
      setShown(to);
      return;
    }
    let frame = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / 450);
      from.current = Math.round(begin + (to - begin) * p);
      setShown(from.current);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return shown;
}

function useBounce(trigger: number) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef(trigger);
  useEffect(() => {
    if (trigger > last.current && ref.current && !reducedMotion()) {
      ref.current.classList.remove("bounce");
      void ref.current.offsetWidth;
      ref.current.classList.add("bounce");
    }
    last.current = trigger;
  }, [trigger]);
  return ref;
}

export function Game({ seed, questions }: { seed: Seed; questions: readonly QuestionSummary[] }) {
  const router = useRouter();
  const titles = useMemo(() => new Map(questions.map((q) => [q.slug, q.question])), [questions]);
  const [game, setGame] = useState<GameState>(idle);
  const [value, setValue] = useState("");
  const [miss, setMiss] = useState<Miss | null>(null);
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [shareStatus, setShareStatus] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);

  const prompts: readonly PromptRecord[] = game.phase === "idle" ? [] : game.prompts;
  const points = totalPoints(prompts);
  const stageIdx = stageIndex(points);
  const stage = stageFor(points);
  const shownPoints = useCountUp(points);
  const animalRef = useBounce(stageIdx);
  const resultRef = useBounce(stageIdx);
  const current = game.phase === "playing" ? game.prompts[game.index]! : null;
  const locked = current !== null && isLocked(current);
  const attemptCount = current?.attempts.length ?? 0;
  const index = game.phase === "playing" ? game.index : -1;
  const finished = game.phase === "finished" ? game : null;

  useEffect(() => {
    const saved = findUnfinished(browserStorage(), seed);
    if (saved && saved.prompts.every((p) => titles.has(p.slug))) setGame(saved);
  }, [seed, titles]);

  useEffect(() => {
    if (game.phase !== "idle") saveGame(browserStorage(), game);
  }, [game]);

  useEffect(() => {
    if (index < 0) return;
    if (locked) nextButton.current?.focus();
    else input.current?.focus();
  }, [index, locked, attemptCount]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (game.phase === "idle" && e.key === "Enter" && e.target === document.body) begin();
      if (finished && (e.key === "s" || e.key === "S") && !(e.target instanceof HTMLInputElement)) void share();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  function begin() {
    setGame(
      start(
        seed,
        pickQuestions(
          seed,
          questions.map((q) => q.slug),
          PROMPT_COUNT,
        ),
        Date.now(),
      ),
    );
    setProblem(null);
  }

  async function submit(raw: string) {
    const text = raw.trim();
    if (checking || text === "" || !current || locked) return;
    setChecking(true);
    setProblem(null);
    try {
      const result = await checkAnswer(current.slug, text);
      if (result.kind === "error") {
        setProblem("Could not check that answer. Try again.");
      } else if (result.kind === "hit") {
        setGame((g) => attempt(g, text, { kind: "hit", tier: result.tier, canonical: result.canonical }, Date.now()));
        setMiss(null);
        setValue("");
      } else {
        setGame((g) => attempt(g, text, { kind: "miss" }, Date.now()));
        setMiss({ text, suggestions: result.suggestions });
        setValue("");
      }
    } catch {
      setProblem("Could not reach the server. Try again.");
    } finally {
      setChecking(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void submit(value);
  }

  function advance() {
    setMiss(null);
    setValue("");
    setGame((g) => next(g, Date.now()));
  }

  function doSkip() {
    if (locked || checking) return;
    setMiss(null);
    setGame((g) => skip(g));
  }

  async function share() {
    if (!finished) return;
    const text = shareText(seed, finished.prompts, `${location.origin}${gameHref(seed)}`);
    try {
      await navigator.clipboard.writeText(text);
      setShareStatus("Copied. Paste it in your group chat.");
    } catch {
      setShareStatus("Copy failed. Select the grid above and copy it by hand.");
    }
  }

  const hit = current ? hitOf(current) : undefined;
  const tried = current ? current.attempts.filter((a) => a.outcome === "miss").map((a) => a.text) : [];

  return (
    <section className="window" aria-label="Game" data-stage={stageIdx}>
      <div className="titlebar">
        <span className="dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="tab">walrus.py</span>
      </div>

      {game.phase === "idle" && (
        <div className="screen">
          <p className="repl">
            <span className="ps">&gt;&gt;&gt;</span> import walrus
          </p>
          <p className="repl">
            <span className="ps">&gt;&gt;&gt;</span> walrus.play()
          </p>
          <p className="lede">
            Seven prompts, one answer each. Name something and score by how rare it is. Start as a worm. Finish as a walrus.
          </p>
          <div className="row">
            <button type="button" className="btn primary" onClick={begin}>
              Play <kbd>Enter</kbd>
            </button>
          </div>
        </div>
      )}

      {game.phase === "playing" && current && (
        <div className="screen">
          <div className="hud">
            <div
              className="progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={PROMPT_COUNT}
              aria-valuenow={game.index + (locked ? 1 : 0)}
              aria-label="Prompt progress"
            >
              {Array.from({ length: PROMPT_COUNT }, (_, i) => (
                <i key={i} className={i < game.index + (locked ? 1 : 0) ? "done" : i === game.index ? "cur" : undefined} />
              ))}
            </div>
            <div className="stats">
              <span className="prompt-count">
                {game.index + 1} / {PROMPT_COUNT}
              </span>
              <span className="points">
                <b>{shownPoints}</b> pts
              </span>
              <div className="animal" ref={animalRef}>
                <span aria-hidden="true">{stage.glyph}</span> {stage.name}
              </div>
            </div>
          </div>

          <form autoComplete="off" onSubmit={onSubmit}>
            <label htmlFor="answer" className="prompt">
              <span className="ps">&gt;&gt;&gt;</span> {titles.get(current.slug) ?? current.slug}
            </label>
            <input
              id="answer"
              ref={input}
              value={value}
              disabled={locked}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Tab" && !e.shiftKey && value === "") {
                  e.preventDefault();
                  doSkip();
                }
              }}
              maxLength={100}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              placeholder="type an answer"
            />
            <div className="row">
              <button className="btn primary" type="submit" disabled={locked || checking}>
                Submit <kbd>Enter</kbd>
              </button>
              <button className="btn" type="button" disabled={locked || checking} onClick={doSkip}>
                Skip <kbd>Tab</kbd>
              </button>
            </div>
          </form>

          <div className="feedback" aria-live="polite">
            {hit ? (
              <>
                {tierTag(hit.tier)} <b className="gain">+{TIER_POINTS[hit.tier]}</b>
                <p>
                  You said <b>{hit.canonical}</b>.
                </p>
              </>
            ) : current.skipped ? (
              <>
                <span className="tag t0">skipped</span>
                <p>You skipped this one.</p>
              </>
            ) : miss ? (
              <>
                <span className="tag t0">not in our list</span>
                <p>&quot;{miss.text}&quot; is not in our list. Try again or skip.</p>
                {miss.suggestions.length > 0 && (
                  <>
                    <p className="rarer-title">did you mean</p>
                    <div className="row suggestions">
                      {miss.suggestions.map((s) => (
                        <button key={s} type="button" className="btn small" disabled={checking} onClick={() => void submit(s)}>
                          {s}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </>
            ) : null}
            {!hit && !current.skipped && tried.length > 0 && <p className="tried">Tried: {tried.join(", ")}</p>}
            {problem && (
              <p className="error" role="alert">
                {problem}
              </p>
            )}
          </div>

          {locked && (
            <div className="row">
              <button type="button" className="btn primary" ref={nextButton} onClick={advance}>
                {game.index + 1 >= PROMPT_COUNT ? "Results" : "Next"} <kbd>Enter</kbd>
              </button>
            </div>
          )}
        </div>
      )}

      {finished && (
        <div className="screen">
          <p className="repl">
            <span className="ps">&gt;&gt;&gt;</span> walrus.result()
          </p>
          <div className="result-animal" ref={resultRef}>
            {stage.glyph} {stage.name}
          </div>
          <p className="result-line">
            {points}/{MAX_POINTS} points. Seed {seed}.
          </p>
          <pre className="grid" aria-label="Result grid">
            {finished.prompts.map((p) => TIER_SQUARES[promptTier(p)]).join("")}
          </pre>
          <div className="row">
            <button type="button" className="btn primary" onClick={() => void share()}>
              Share <kbd>S</kbd>
            </button>
            <button type="button" className="btn" onClick={() => router.push(gameHref(randomSeed()))}>
              Play another
            </button>
          </div>
          <p className="status" aria-live="polite">
            {shareStatus}
          </p>
          <Reveal prompts={finished.prompts} />
        </div>
      )}
    </section>
  );
}
