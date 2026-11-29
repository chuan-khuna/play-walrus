"use client";

import { Button } from "../ui/Button";
import { Tag } from "../ui/Tag";
import { useEffect, useId, useState } from "react";
import { revealGame } from "../../../app/actions";
import type { RevealedQuestion } from "@/lib/api";
import { hitOf, promptTier, type PromptRecord } from "@/lib/game";
import { TIER_LABELS, TIER_POINTS, TIERS, type Tier } from "@/lib/scoring";

const PREVIEW = 12;

export function tierTag(tier: Tier) {
  return (
    <Tag tier={tier}>
      tier {tier} - {TIER_LABELS[tier]}
    </Tag>
  );
}

function TierList({
  tier,
  answers,
  hit,
}: {
  tier: Tier;
  answers: readonly string[];
  hit: string | undefined;
}) {
  const [all, setAll] = useState(false);
  const shown = answers.filter((a, i) => all || i < PREVIEW || a === hit);
  const hidden = answers.length - shown.length;
  return (
    <section className="tier">
      <h4>
        {tierTag(tier)} <span className="count">{answers.length} answers</span>
      </h4>
      <ul className="chips">
        {shown.map((a) => (
          <li
            key={a}
            className={a === hit ? `chip t${tier} hit` : `chip t${tier}`}
          >
            {a}
            {a === hit && <b> (your answer)</b>}
          </li>
        ))}
      </ul>
      {(hidden > 0 || all) && answers.length > PREVIEW && (
        <Button small aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? "Show fewer" : `Show all ${answers.length}`}
        </Button>
      )}
    </section>
  );
}

function Block({
  prompt,
  revealed,
}: {
  prompt: PromptRecord;
  revealed: RevealedQuestion | undefined;
}) {
  const tier = promptTier(prompt);
  const hit = hitOf(prompt);
  return (
    <article className="rv">
      <h3>
        <span className="ps">&gt;&gt;&gt;</span>{" "}
        {revealed?.question ?? prompt.slug}
      </h3>
      <p className="rv-out">
        {tier > 0 ? (
          <>
            {tierTag(tier as Tier)} <b>+{TIER_POINTS[tier]}</b>
          </>
        ) : (
          <Tag>
            {prompt.timedOut
              ? "time's up"
              : prompt.skipped
                ? "skipped"
                : "no answer"}
          </Tag>
        )}
      </p>
      {prompt.attempts.length > 0 && (
        <ol className="attempts" aria-label="Your attempts">
          {prompt.attempts.map((a, i) => (
            <li key={i}>
              <span className={a.outcome === "hit" ? "ok" : "no"}>
                {a.outcome === "hit" ? "hit" : "miss"}
              </span>{" "}
              {a.text}
            </li>
          ))}
        </ol>
      )}
      {revealed &&
        TIERS.map((t) => (
          <TierList
            key={t}
            tier={t}
            answers={revealed.tiers[t]}
            hit={hit?.canonical}
          />
        ))}
    </article>
  );
}

type Loaded =
  | { status: "loading" }
  | { status: "failed" }
  | { status: "ok"; questions: readonly RevealedQuestion[] };

export function Reveal({ prompts }: { prompts: readonly PromptRecord[] }) {
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });
  const titleId = useId();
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

  return (
    <section className="reveal" aria-labelledby={titleId}>
      <h2 id={titleId}>Reveal</h2>
      {loaded.status === "loading" && (
        <p role="status">Loading the answers...</p>
      )}
      {loaded.status === "failed" && (
        <p className="error" role="alert">
          Could not load the answers for this game.
        </p>
      )}
      {loaded.status === "ok" &&
        prompts.map((p) => (
          <Block
            key={p.slug}
            prompt={p}
            revealed={loaded.questions.find((q) => q.slug === p.slug)}
          />
        ))}
    </section>
  );
}
