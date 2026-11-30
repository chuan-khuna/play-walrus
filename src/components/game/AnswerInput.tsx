import type { Ref } from "react";

/** The prompt line and answer box. Tab on an empty box calls `onSkip`. */
export function AnswerInput({
  prompt,
  value,
  disabled,
  onChange,
  onSkip,
  inputRef,
}: {
  readonly prompt: string;
  readonly value: string;
  readonly disabled: boolean;
  readonly onChange: (value: string) => void;
  readonly onSkip: () => void;
  readonly inputRef: Ref<HTMLInputElement>;
}) {
  return (
    <>
      <label htmlFor="answer" className="prompt">
        <span className="ps">&gt;&gt;&gt;</span> {prompt}
      </label>
      <div className="answer-wrap">
        <input
          id="answer"
          ref={inputRef}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Tab" && !e.shiftKey && value === "") {
              e.preventDefault();
              onSkip();
            }
          }}
          maxLength={100}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          placeholder="type an answer"
        />
      </div>
    </>
  );
}
