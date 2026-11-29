import type { ReactNode } from "react";

/**
 * A console window: title bar with dots and a file tab, then the content.
 * `nested` is for a terminal inside another one. It sinks into the parent
 * instead of floating above it.
 */
export function Terminal({
  title,
  label,
  stage,
  nested,
  children,
}: {
  readonly title: string;
  readonly label: string;
  /** Index of the current animal stage, which sets the accent colour. */
  readonly stage?: number;
  readonly nested?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <section
      className={nested ? "window nested" : "window"}
      aria-label={label}
      data-stage={stage}
    >
      <div className="titlebar">
        <span className="dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="tab">{title}</span>
      </div>
      {children}
    </section>
  );
}
