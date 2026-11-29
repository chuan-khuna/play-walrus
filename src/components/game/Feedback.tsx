import { Tag } from "@/components/ui/Tag";

/** Answers the player already tried on this prompt, struck through. */
export function TriedWords({ words }: { readonly words: readonly string[] }) {
  if (words.length === 0) return null;
  return (
    <>
      <p className="rarer-title">tried</p>
      <div className="row tried">
        {words.map((w, i) => (
          <Tag key={i}>{w}</Tag>
        ))}
      </div>
    </>
  );
}

/** Stored spellings close to the last miss. Pressing one submits it. */
export function Suggestions({
  words,
  disabled,
  onPick,
}: {
  readonly words: readonly string[];
  readonly disabled: boolean;
  readonly onPick: (word: string) => void;
}) {
  if (words.length === 0) return null;
  return (
    <>
      <p className="rarer-title">did you mean</p>
      <div className="suggestions">
        {words.map((w) => (
          <button
            key={w}
            type="button"
            className="suggest-card"
            disabled={disabled}
            onClick={() => onPick(w)}
          >
            {w}
          </button>
        ))}
      </div>
    </>
  );
}

/** The accepted answer, in the same card shape as a suggestion. `meta` holds the tier tag and points. */
export function YouSaid({
  word,
  meta,
}: {
  readonly word: string;
  readonly meta: React.ReactNode;
}) {
  return (
    <>
      <p className="rarer-title">you said</p>
      <div className="answer-card">
        <span className="answer-word">{word}</span>
        <span className="answer-meta">{meta}</span>
      </div>
    </>
  );
}
