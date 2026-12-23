import { useEffect } from "react";
import { prefersReducedMotion } from "./reducedMotion";

const LEVELS = ["high", "low", "minimal"] as const;
type Quality = (typeof LEVELS)[number];

const WINDOW_FRAMES = 60;
const SLOW_FRAME_MS = 30; // Roughly 33fps.
const STRIKES_TO_DROP = 2;

function startingQuality(): Quality {
  const nav = navigator as Navigator & { deviceMemory?: number };
  if ((nav.deviceMemory ?? 8) <= 2 || (nav.hardwareConcurrency ?? 8) <= 2) return "low";
  return "high";
}

/**
 * Watches its own frame rate. If the set can't keep up, it quietly drops its most
 * expensive effects, one level at a time, and never needs to be told.
 */
export function useAdaptiveQuality() {
  useEffect(() => {
    const root = document.documentElement;
    let level = LEVELS.indexOf(startingQuality());
    root.dataset.quality = LEVELS[level];
    if (prefersReducedMotion()) return;

    let frame = 0;
    let last = performance.now();
    let total = 0;
    let count = 0;
    let strikes = 0;
    const startedAt = last;

    const tick = (now: number) => {
      const delta = now - last;
      last = now;
      frame = requestAnimationFrame(tick);
      // Skip the page settling in, and any gap from the tab being in the background.
      if (document.hidden || delta > 250 || now - startedAt < 1500) return;
      total += delta;
      count += 1;
      if (count < WINDOW_FRAMES) return;
      strikes = total / count > SLOW_FRAME_MS ? strikes + 1 : 0;
      total = 0;
      count = 0;
      if (strikes >= STRIKES_TO_DROP) {
        strikes = 0;
        level += 1;
        root.dataset.quality = LEVELS[level];
        if (level === LEVELS.length - 1) cancelAnimationFrame(frame);
      }
    };
    if (level < LEVELS.length - 1) frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
}
