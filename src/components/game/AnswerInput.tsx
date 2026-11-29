import { POWER_AT } from "@/components/game/PowerMode";
import type { Ref } from "react";

/** The prompt line and answer box. Tab on an empty box calls `onSkip`. */
export function AnswerInput({
  prompt,
  value,
  disabled,
  onChange,
  onSkip,
  inputRef,
  combo = 0,
}: {
  readonly prompt: string;
  readonly value: string;
  readonly disabled: boolean;
  readonly onChange: (value: string) => void;
  readonly onSkip: () => void;
  readonly inputRef: Ref<HTMLInputElement>;
  /** Keystroke combo from power mode. */
  readonly combo?: number;
}) {
  return (
    <>
      <label htmlFor="answer" className="prompt">
        <span className="ps">&gt;&gt;&gt;</span> {prompt}
      </label>
      <div className="answer-wrap">
        {combo >= 3 && (
          <span
            className="combo"
            data-power={combo >= POWER_AT}
            aria-hidden="true"
          >
            x{combo}
          </span>
        )}
        <input
          data-power={combo >= POWER_AT ? "on" : "off"}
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
