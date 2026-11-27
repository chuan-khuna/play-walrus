"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Reveal } from "./Reveal";
import { promptTier, totalPoints } from "@/lib/game";
import { MAX_POINTS, PROMPT_COUNT, TIER_SQUARES, stageFor } from "@/lib/scoring";
import { gameHref } from "@/lib/seed";
import { browserStorage, clearGames, loadGames, type SavedGame } from "@/lib/storage";

const gameId = (g: SavedGame) => `${g.seed}:${g.startedAt}`;

function when(g: SavedGame): string {
  const at = g.phase === "finished" ? g.finishedAt : g.startedAt;
  return new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function Saved({ game }: { game: SavedGame }) {
  const [open, setOpen] = useState(false);
  const points = totalPoints(game.prompts);
  const stage = stageFor(points);
  const done = game.phase === "finished";
  return (
    <li className="saved">
      <div className="saved-head">
        <output className="seed">{game.seed}</output>
        <time>{when(game)}</time>
      </div>
      <p className="result-line">
        <span aria-hidden="true">{stage.glyph}</span> {stage.name}, {points}/{MAX_POINTS} points
        {!done && ` (in progress, prompt ${game.index + 1}/${PROMPT_COUNT})`}
      </p>
      <pre className="grid small" aria-label="Result grid">
        {game.prompts.map((p) => TIER_SQUARES[promptTier(p)]).join("")}
      </pre>
      <div className="row">
        {done && (
          <button type="button" className="btn small" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? "Hide answers" : "View answers"}
          </button>
        )}
        <Link className="btn small" href={gameHref(game.seed)}>
          {done ? "Play again" : "Resume"}
        </Link>
      </div>
      {open && done && <Reveal prompts={game.prompts} />}
    </li>
  );
}

export function History() {
  const [games, setGames] = useState<SavedGame[] | null>(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    setGames(loadGames(browserStorage()));
  }, []);

  function clear() {
    clearGames(browserStorage());
    setGames([]);
    setConfirming(false);
  }

  return (
    <section className="window" aria-label="Saved games">
      <div className="titlebar">
        <span className="dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="tab">history.py</span>
      </div>
      <div className="screen">
        <p className="repl">
          <span className="ps">&gt;&gt;&gt;</span> walrus.history()
        </p>
        {games === null && <p role="status">Loading saved games...</p>}
        {games?.length === 0 && (
          <p>
            No saved games yet. Finish a game and it shows up here. <Link href="/">Play now</Link>.
          </p>
        )}
        {games && games.length > 0 && (
          <>
            <ol className="history">
              {games.map((g) => (
                <Saved key={gameId(g)} game={g} />
              ))}
            </ol>
            {confirming ? (
              <div className="confirm" role="alertdialog" aria-label="Confirm clear history">
                <p>Delete all {games.length} saved games from this browser? This cannot be undone.</p>
                <div className="row">
                  <button type="button" className="btn small" onClick={clear}>
                    Yes, clear history
                  </button>
                  <button type="button" className="btn small" onClick={() => setConfirming(false)}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="row">
                <button type="button" className="btn small" onClick={() => setConfirming(true)}>
                  Clear history
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
