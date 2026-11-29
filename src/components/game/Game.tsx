"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { checkAnswer } from "@app/actions";
import { AnswerInput } from "@/components/game/AnswerInput";
import { Button } from "@/components/ui/Button";
import { SeedButton } from "@/components/seed/SeedButton";
import { Tag } from "@/components/ui/Tag";
import { Terminal } from "@/components/ui/Terminal";
import { usePowerMode } from "@/components/game/PowerMode";
import { Timer } from "@/components/game/Timer";
import { TierCells } from "@/components/ui/TierCells";
import { Reveal, tierTag } from "@/components/reveal/Reveal";
import { Score } from "@/components/game/Score";
import { Suggestions, TriedWords, YouSaid } from "@/components/game/Feedback";
import {
  attempt,
  hitOf,
  idle,
  isLocked,
  next,
  openCurrent,
  promptTier,
  skip,
  start,
  timeUp,
  totalPoints,
  type Game as GameState,
  type PromptRecord,
} from "@/lib/game";
import { pickQuestions, type QuestionSummary } from "@/lib/questions";
import {
  MAX_POINTS,
  PROMPT_COUNT,
  TIER_POINTS,
  stageFor,
  stageIndex,
} from "@/lib/scoring";
import { gameHref, randomSeed, type Seed } from "@/lib/seed";
import { shareText } from "@/lib/share";
import { browserStorage, findUnfinished, saveGame } from "@/lib/storage";

type Miss = { readonly text: string; readonly suggestions: readonly string[] };

const reducedMotion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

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

export function Game({
  seed,
  questions,
}: {
  seed: Seed;
  questions: readonly QuestionSummary[];
}) {
  const router = useRouter();
  const titles = useMemo(
    () => new Map(questions.map((q) => [q.slug, q.question])),
    [questions],
  );
  const [game, setGame] = useState<GameState>(idle);
  const [value, setValue] = useState("");
  const [miss, setMiss] = useState<Miss | null>(null);
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [shareStatus, setShareStatus] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const power = usePowerMode(input);

  const prompts: readonly PromptRecord[] =
    game.phase === "idle" ? [] : game.prompts;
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
    if (index >= 0) setGame((g) => openCurrent(g, Date.now()));
  }, [index]);

  useEffect(() => {
    if (index < 0) return;
    if (locked) nextButton.current?.focus();
    else input.current?.focus();
  }, [index, locked, attemptCount]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (
        game.phase === "idle" &&
        e.key === "Enter" &&
        e.target === document.body
      )
        begin();
      if (
        finished &&
        (e.key === "s" || e.key === "S") &&
        !(e.target instanceof HTMLInputElement)
      )
        void share();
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
        setGame((g) =>
          attempt(
            g,
            text,
            { kind: "hit", tier: result.tier, canonical: result.canonical },
            Date.now(),
          ),
        );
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

  function expire() {
    setMiss(null);
    setGame((g) => timeUp(g));
  }

  function doSkip() {
    if (locked || checking) return;
    setMiss(null);
    setGame((g) => skip(g));
  }

  async function share() {
    if (!finished) return;
    const text = shareText(
      seed,
      finished.prompts,
      `${location.origin}${gameHref(seed)}`,
    );
    try {
      await navigator.clipboard.writeText(text);
      setShareStatus("Copied. Paste it in your group chat.");
    } catch {
      setShareStatus("Copy failed. Select the grid above and copy it by hand.");
    }
  }

  const hit = current ? hitOf(current) : undefined;
  const tried = current
    ? current.attempts.filter((a) => a.outcome === "miss").map((a) => a.text)
    : [];

  return (
    <Terminal title="walrus.py" label="Game" stage={stageIdx}>
      {game.phase === "idle" && (
        <div className="screen">
          <p className="repl">
            <span className="ps">&gt;&gt;&gt;</span> import walrus
          </p>
          <p className="repl">
            <span className="ps">&gt;&gt;&gt;</span> walrus.play()
          </p>
          <p className="lede">
            Seven prompts, one answer each. Name something and score by how rare
            it is. Start as an intern. Finish as a principal engineer.
          </p>
          <div className="row">
            <Button primary kbd="Enter" onClick={begin}>
              Play
            </Button>
          </div>
        </div>
      )}

      {game.phase === "playing" && current && (
        <div className="screen">
          <Score
            index={game.index}
            locked={locked}
            tiers={prompts.map(promptTier)}
            points={shownPoints}
            stage={stage}
            animalRef={animalRef}
          />

          <Timer
            key={game.index}
            prompt={current}
            locked={locked}
            hold={checking}
            onExpire={expire}
          />

          <form autoComplete="off" onSubmit={onSubmit}>
            <AnswerInput
              prompt={titles.get(current.slug) ?? current.slug}
              value={value}
              disabled={locked}
              onChange={(v) => {
                setValue(v);
                power.type();
              }}
              combo={power.combo}
              onSkip={doSkip}
              inputRef={input}
            />
            <div className="row">
              <Button
                primary
                type="submit"
                kbd="Enter"
                disabled={locked || checking}
              >
                Submit
              </Button>
              <Button kbd="Tab" disabled={locked || checking} onClick={doSkip}>
                Skip
              </Button>
            </div>
          </form>

          <div className="feedback" aria-live="polite">
            {hit ? (
              <>
                <YouSaid
                  word={hit.canonical}
                  meta={
                    <>
                      {tierTag(hit.tier)}{" "}
                      <b className="gain">+{TIER_POINTS[hit.tier]}</b>
                    </>
                  }
                />
              </>
            ) : current.timedOut ? (
              <>
                <Tag>time&apos;s up</Tag>
                <p>You ran out of time on this one.</p>
              </>
            ) : current.skipped ? (
              <>
                <Tag>skipped</Tag>
                <p>You skipped this one.</p>
              </>
            ) : miss ? (
              <>
                <Suggestions
                  words={miss.suggestions}
                  disabled={checking}
                  onPick={(w) => void submit(w)}
                />
              </>
            ) : null}
            {!hit && !current.skipped && <TriedWords words={tried} />}
            {problem && (
              <p className="error" role="alert">
                {problem}
              </p>
            )}
          </div>

          {locked && (
            <div className="row">
              <Button primary ref={nextButton} kbd="Enter" onClick={advance}>
                {game.index + 1 >= PROMPT_COUNT ? "Results" : "Next"}
              </Button>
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
            {stage.name}
          </div>
          <p className="result-line">
            {points}/{MAX_POINTS} points. Seed <SeedButton seed={seed} />
          </p>
          <TierCells
            tiers={finished.prompts.map(promptTier)}
            label="Result grid"
          />
          <div className="row">
            <Button primary kbd="S" onClick={() => void share()}>
              Share
            </Button>
            <Button onClick={() => router.push(gameHref(randomSeed()))}>
              Play another
            </Button>
          </div>
          <p className="status" aria-live="polite">
            {shareStatus}
          </p>
          <Reveal prompts={finished.prompts} />
        </div>
      )}
    </Terminal>
  );
}
