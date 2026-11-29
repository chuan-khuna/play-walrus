"use client";

import { Tag } from "@/components/ui/Tag";
import { Terminal } from "@/components/ui/Terminal";
import { useEffect, useState } from "react";
import { revealGame } from "@app/actions";
import type { RevealedQuestion } from "@/lib/api";
import { hitOf, promptTier, type PromptRecord } from "@/lib/game";
import { TIER_LABELS, TIER_POINTS, TIERS, type Tier } from "@/lib/scoring";

export function tierTag(tier: Tier) {
  return (
    <Tag tier={tier}>
      tier {tier} - {TIER_LABELS[tier]}
    </Tag>
  );
}

const tierNote = (tier: Tier, count?: number) => (
  <span className={`note t${tier}`}>
    # {TIER_LABELS[tier]} +{TIER_POINTS[tier]}
    {count !== undefined && ` · ${count} answers`}
  </span>
);

function outcomeText(prompt: PromptRecord): string {
  if (prompt.timedOut) return "time's up";
  if (prompt.skipped) return "skipped";
  return "no answer";
}

/** One row per prompt: the question, what the player said, and the tier it scored. */
function YourAnswers({
  prompts,
  titles,
}: {
  prompts: readonly PromptRecord[];
  titles: ReadonlyMap<string, string>;
}) {
  return (
    <ol className="yours">
      {prompts.map((p) => {
        const tier = promptTier(p);
        const hit = hitOf(p);
        const misses = p.attempts.filter((a) => a.outcome === "miss");
        return (
          <li key={p.slug}>
            <p className="yours-q">{titles.get(p.slug) ?? p.slug}</p>
            <p className="yours-a">
              {hit ? (
                <b className={`t${tier}`}>&apos;{hit.canonical}&apos;</b>
              ) : (
                <span className="muted">None</span>
              )}{" "}
              {tier > 0 ? (
                tierNote(tier as Tier)
              ) : (
                <span className="note t0"># {outcomeText(p)}</span>
              )}
            </p>
            {misses.length > 0 && (
              <p className="yours-tried">
                # tried: <s>{misses.map((m) => m.text).join(", ")}</s>
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Every answer of one prompt, tier by tier, as running text. The player's own answer is marked. */
function Sheet({
  prompt,
  revealed,
}: {
  prompt: PromptRecord;
  revealed: RevealedQuestion | undefined;
}) {
  const hit = hitOf(prompt)?.canonical;
  return (
    <details className="sheet">
      <summary>{revealed?.question ?? prompt.slug}</summary>
      {revealed &&
        TIERS.map((t) => (
          <p key={t} className="sheet-tier">
            {tierNote(t, revealed.tiers[t].length)}
            <br />
            {revealed.tiers[t].map((a, i) => (
              <span key={a}>
                {i > 0 && ", "}
                {a === hit ? <mark className={`mine t${t}`}>{a}</mark> : a}
              </span>
            ))}
          </p>
        ))}
    </details>
  );
}

type Loaded =
  | { status: "loading" }
  | { status: "failed" }
  | { status: "ok"; questions: readonly RevealedQuestion[] };

export function Reveal({ prompts }: { prompts: readonly PromptRecord[] }) {
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });
  const slugKey = prompts.map((p) => p.slug).join(",");

  useEffect(() => {
    let cancelled = false;
    setLoaded({ status: "loading" });
    revealGame(slugKey.split(","))
      .then(
        (r) =>
          !cancelled &&
          setLoaded(
            r.kind === "ok"
              ? { status: "ok", questions: r.questions }
              : { status: "failed" },
          ),
      )
      .catch(() => !cancelled && setLoaded({ status: "failed" }));
    return () => {
      cancelled = true;
    };
  }, [slugKey]);

  if (loaded.status !== "ok") {
    return (
      <Terminal title="reveal.log" label="Reveal" nested>
        <div className="screen reveal">
          <p className="repl">
            <span className="ps">&gt;&gt;&gt;</span> walrus.reveal()
          </p>
          {loaded.status === "loading" && (
            <p role="status">Loading the answers...</p>
          )}
          {loaded.status === "failed" && (
            <p className="error" role="alert">
              Could not load the answers for this game.
            </p>
          )}
        </div>
      </Terminal>
    );
  }

  const titles = new Map(loaded.questions.map((q) => [q.slug, q.question]));
  return (
    <>
      <Terminal title="your_answers.log" label="Your answers" nested>
        <div className="screen reveal">
          <p className="repl">
            <span className="ps">&gt;&gt;&gt;</span> walrus.answers()
          </p>
          <YourAnswers prompts={prompts} titles={titles} />
          <p className="repl">
            <span className="ps">&gt;&gt;&gt;</span>{" "}
            <span className="cursor" aria-hidden="true" />
          </p>
        </div>
      </Terminal>
      <Terminal title="answer_sheets.log" label="Full answer sheets" nested>
        <div className="screen reveal">
          <p className="repl">
            <span className="ps">&gt;&gt;&gt;</span> walrus.sheets()
          </p>
          {prompts.map((p) => (
            <Sheet
              key={p.slug}
              prompt={p}
              revealed={loaded.questions.find((q) => q.slug === p.slug)}
            />
          ))}
          <p className="repl">
            <span className="ps">&gt;&gt;&gt;</span>{" "}
            <span className="cursor" aria-hidden="true" />
          </p>
        </div>
      </Terminal>
    </>
  );
}
