"use client";

import { useEffect, useRef, type RefObject } from "react";

/** A pause this long starts the next dash from scratch. */
const IDLE_MS = 1200;

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Viewport position of the caret in a single-line input. */
type Point = { x: number; y: number };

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

/**
 * Ninja cursor: a block cursor that dashes from the old caret to the new one,
 * leaving a fading streak along the way.
 */
function ninja(from: Point, to: Point, height: number) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  const top = (p: Point) => p.y - height / 2;
  const streak = document.createElement("i");
  Object.assign(streak.style, {
    position: "fixed",
    left: `${from.x}px`,
    top: `${top(from)}px`,
    width: `${dist}px`,
    height: `${height}px`,
    transformOrigin: "0 50%",
    transform: `rotate(${Math.atan2(dy, dx)}rad)`,
    background: "linear-gradient(90deg, transparent, var(--ink))",
    opacity: "0.5",
    pointerEvents: "none",
    zIndex: "50",
  });
  const block = document.createElement("i");
  Object.assign(block.style, {
    position: "fixed",
    left: `${to.x}px`,
    top: `${top(to)}px`,
    width: "8px",
    height: `${height}px`,
    background: "var(--ink)",
    pointerEvents: "none",
    zIndex: "50",
  });
  if (dist >= 1) document.body.append(streak);
  document.body.append(block);
  const fade = { duration: 200, easing: "cubic-bezier(0.34, 1.26, 0.84, 1)" };
  if (dist >= 1) {
    streak
      .animate([{ opacity: 0.5 }, { opacity: 0 }], fade)
      .addEventListener("finish", () => streak.remove());
  }
  block
    .animate(
      [
        { transform: `translate(${-dx}px, ${-dy}px)`, opacity: 1 },
        { transform: "translate(0, 0)", opacity: 0.9, offset: 0.5 },
        { transform: "translate(0, 0)", opacity: 0 },
      ],
      fade,
    )
    .addEventListener("finish", () => block.remove());
}

/**
 * Ninja cursor for the answer box: each character typed makes a block cursor
 * dash from the old caret to the new one. Call `type()` after each change.
 */
export function useNinjaCursor(input: RefObject<HTMLInputElement | null>) {
  const length = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const ctx = useRef<CanvasRenderingContext2D | null>(null);
  const last = useRef<Point | null>(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  function type() {
    const el = input.current;
    if (!el) return;
    const grew = el.value.length > length.current;
    length.current = el.value.length;
    if (!grew || reduced()) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      last.current = null;
    }, IDLE_MS);
    ctx.current ??= document.createElement("canvas").getContext("2d");
    const measure = ctx.current;
    if (!measure) return;
    // Wait a frame so the box has scrolled to keep the caret in view.
    requestAnimationFrame(() => {
      const { x, y } = caretPoint(el, measure);
      const from = last.current ?? { x, y };
      ninja(from, { x, y }, parseFloat(getComputedStyle(el).fontSize) * 1.2);
      last.current = { x, y };
    });
  }

  return { type };
}
