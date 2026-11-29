"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

const COLORS = [
  "var(--worm)",
  "var(--garter)",
  "var(--boa)",
  "var(--python)",
  "var(--walrus)",
];
/** A keystroke within this long of the last one keeps the combo going. */
const COMBO_WINDOW_MS = 1200;
/** From this combo on the caret goes rainbow and the window shakes. */
export const POWER_AT = 10;

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** Viewport position of the caret in a single-line input. */
function caretPoint(el: HTMLInputElement, ctx: CanvasRenderingContext2D) {
  const cs = getComputedStyle(el);
  ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const rect = el.getBoundingClientRect();
  const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth);
  const width = ctx.measureText(
    el.value.slice(0, el.selectionStart ?? el.value.length),
  ).width;
  return {
    x: rect.left + pad + width - el.scrollLeft,
    y: rect.top + rect.height / 2,
  };
}

function burst(x: number, y: number, count: number) {
  for (let i = 0; i < count; i++) {
    const spark = document.createElement("i");
    const size = rand(3, 7);
    Object.assign(spark.style, {
      position: "fixed",
      left: `${x}px`,
      top: `${y}px`,
      width: `${size}px`,
      height: `${size}px`,
      background: COLORS[Math.floor(Math.random() * COLORS.length)],
      pointerEvents: "none",
      zIndex: "50",
    });
    document.body.append(spark);
    spark
      .animate(
        [
          { transform: "translate(0, 0) scale(1)", opacity: 1 },
          {
            transform: `translate(${rand(-45, 45)}px, ${rand(-70, -8)}px) scale(0)`,
            opacity: 0,
          },
        ],
        { duration: rand(450, 800), easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" },
      )
      .addEventListener("finish", () => spark.remove());
  }
}

function shake(target: Element | null) {
  target?.animate(
    [
      { transform: "translate(0, 0)" },
      { transform: `translate(${rand(-3, 3)}px, ${rand(-3, 3)}px)` },
      { transform: `translate(${rand(-3, 3)}px, ${rand(-3, 3)}px)` },
      { transform: "translate(0, 0)" },
    ],
    { duration: 140 },
  );
}

/**
 * "Power mode" for the answer box: every character typed throws sparks from
 * the caret and builds a combo. At \`POWER_AT\` the window shakes too.
 * Call \`type()\` after each change. Returns the current combo.
 */
export function usePowerMode(input: RefObject<HTMLInputElement | null>) {
  const [combo, setCombo] = useState(0);
  const count = useRef(0);
  const length = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const ctx = useRef<CanvasRenderingContext2D | null>(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  function type() {
    const el = input.current;
    if (!el) return;
    const grew = el.value.length > length.current;
    length.current = el.value.length;
    if (!grew || reduced()) return;
    count.current += 1;
    setCombo(count.current);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      count.current = 0;
      setCombo(0);
    }, COMBO_WINDOW_MS);
    ctx.current ??= document.createElement("canvas").getContext("2d");
    if (!ctx.current) return;
    const { x, y } = caretPoint(el, ctx.current);
    burst(x, y, Math.min(4 + Math.floor(count.current / 2), 14));
    if (count.current >= POWER_AT) shake(el.closest(".window"));
  }

  return { combo, type };
}
