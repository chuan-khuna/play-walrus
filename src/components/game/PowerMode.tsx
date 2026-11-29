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

const PIXEL = 4;
const snap = (n: number) => Math.round(n / PIXEL) * PIXEL;
/** Pixels in a tail behind each spark. */
const TAIL = 4;

function pixel(x: number, y: number, size: number, color: string) {
  const el = document.createElement("i");
  Object.assign(el.style, {
    position: "fixed",
    left: `${snap(x)}px`,
    top: `${snap(y)}px`,
    width: `${size}px`,
    height: `${size}px`,
    background: color,
    pointerEvents: "none",
    zIndex: "50",
  });
  document.body.append(el);
  return el;
}

/** Sparks thrown up from the caret. Each is a square pixel with a fading, shrinking tail on the same path. */
function burst(x: number, y: number, count: number) {
  for (let i = 0; i < count; i++) {
    const color = COLORS[Math.floor(Math.random() * COLORS.length)]!;
    const size = snap(rand(8, 14));
    const dx = snap(rand(-70, 70));
    const dy = snap(rand(-110, -20));
    const duration = rand(600, 950);
    const path = [
      { transform: "translate(0, 0)" },
      { transform: `translate(${snap(dx * 0.6)}px, ${dy}px)`, offset: 0.45 },
      { transform: `translate(${dx}px, ${dy + 56}px)` },
    ];
    for (let k = 0; k <= TAIL; k++) {
      const part = pixel(
        x,
        y,
        Math.max(PIXEL, snap(size * (1 - k * 0.18))),
        color,
      );
      part
        .animate(
          path.map((frame, n) => ({
            ...frame,
            opacity: n === 2 ? 0 : 1 - k * 0.18,
          })),
          {
            duration,
            delay: k * 45,
            easing: "steps(10, end)",
            fill: "backwards",
          },
        )
        .addEventListener("finish", () => part.remove());
    }
  }
}

function shake(target: Element | null) {
  target?.animate(
    [
      { transform: "translate(0, 0)" },
      { transform: `translate(${rand(-4, 4)}px, ${rand(-4, 4)}px)` },
      { transform: `translate(${rand(-4, 4)}px, ${rand(-4, 4)}px)` },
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
    burst(x, y, Math.min(3 + Math.floor(count.current / 3), 9));
    if (count.current >= POWER_AT) shake(el.closest(".window"));
  }

  return { combo, type };
}
