import { useEffect } from "react";
import { lights } from "./lights";
import { prefersReducedMotion } from "./reducedMotion";

/**
 * How the set draws its picture. The tube effect is always on; what changes is
 * how it's made:
 * - high: the full SVG picture tube (Crt.tsx). Only with a real graphics card.
 * - low: the same look, built from a colour grade and static glass, grain and
 *   vignette. Costs next to nothing, on anything.
 * - minimal: as low, with the room lights switched off and the props at rest.
 *
 * Measured on a machine with no graphics card, the SVG tube re-runs on every
 * frame and manages about one; the colour-graded tube holds thirty-plus.
 */
const LEVELS = ["high", "low", "minimal"] as const;
export type Quality = (typeof LEVELS)[number];

/** Judged over time, not frames, so a set that's badly struggling is caught just as fast. */
const WINDOW_MS = 1000;
const SLOW_FRAME_MS = 30; // Roughly 33fps.
/** Below about 12fps, there's no point waiting for a second opinion. */
const HOPELESS_FRAME_MS = 80;
const STRIKES_TO_DROP = 2;

/** True when the browser is drawing without a graphics card, which rules out the SVG tube. */
export function softwareRendering(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl") as WebGLRenderingContext | null;
    if (!gl) return true;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /swiftshader|llvmpipe|software|basic render|softpipe/i.test(renderer);
  } catch {
    return true;
  }
}

function startingQuality(): Quality {
  const nav = navigator as Navigator & { deviceMemory?: number };
  if ((nav.deviceMemory ?? 8) <= 2 || (nav.hardwareConcurrency ?? 8) <= 2) return "minimal";
  if (softwareRendering()) return "low";
  return "high";
}

/** The pinned level from `?quality=`, if any: for judging the picture on any machine. */
export function pinnedQuality(): Quality | null {
  const pinned = new URLSearchParams(window.location.search).get("quality") as Quality | null;
  return pinned && LEVELS.includes(pinned) ? pinned : null;
}

function apply(level: Quality) {
  document.documentElement.dataset.quality = level;
  // At the lowest level the room goes dark: the set lights it, and the props rest.
  if (level === "minimal") lights.dim();
}

/** Sets the starting level at once, before the first paint, so nothing starts too heavy. */
export function initialQuality(): Quality {
  const level = pinnedQuality() ?? startingQuality();
  apply(level);
  return level;
}

/**
 * Watches its own frame rate. If the set can't keep up, it quietly steps down,
 * one level at a time, and never needs to be told.
 */
export function useAdaptiveQuality() {
  useEffect(() => {
    if (pinnedQuality() || prefersReducedMotion()) return;
    let level = LEVELS.indexOf((document.documentElement.dataset.quality as Quality) ?? "high");
    if (level < 0) level = 0;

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
      // Skip the page settling in, and the tab being in the background. Every frame
      // counts otherwise, however long.
      if (document.hidden || now - startedAt < 1500) return;
      total += delta;
      count += 1;
      if (total < WINDOW_MS) return;
      const average = total / count;
      strikes = average > HOPELESS_FRAME_MS ? STRIKES_TO_DROP : average > SLOW_FRAME_MS ? strikes + 1 : 0;
      total = 0;
      count = 0;
      if (strikes >= STRIKES_TO_DROP) {
        strikes = 0;
        level += 1;
        apply(LEVELS[level] ?? "minimal");
        if (level === LEVELS.length - 1) cancelAnimationFrame(frame);
      }
    };
    // Coming back to the tab isn't a slow frame: start the measurement afresh.
    const onVisible = () => {
      last = performance.now();
      total = 0;
      count = 0;
    };
    document.addEventListener("visibilitychange", onVisible);
    if (level < LEVELS.length - 1) frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
}
