import { showClock } from "../game/timeline";
import { useEffect, useRef } from "react";
import { sfx } from "../audio/sfx";
import { AD_AT, AD_MS } from "../broadcast/ads";
import { sponsors } from "../game/episode";
import { prefersReducedMotion } from "../tv/reducedMotion";
import { onFocusedControl } from "./QuestionScreen";

/** The station's own cards either side of the commercial. */
const SLATE_IN_MS = 950;
const SLATE_OUT_MS = 850;

export type BreakPart = "in" | "film" | "out";

/**
 * A station break: the show's card, a product film, and the card that brings
 * you back. The pictures are drawn by the broadcast (ads.ts, scenes.ts); this
 * keeps the time, plays the sounds, and lets a click or Enter skip the lot.
 */
export function CommercialBreak({
  index,
  paused,
  onDone,
  onPart,
}: {
  index: number;
  paused: boolean;
  onDone: () => void;
  onPart: (part: BreakPart, at: number) => void;
}) {
  const done = useRef(onDone);
  done.current = onDone;
  const part = useRef(onPart);
  part.current = onPart;

  // The station clock holds the exact frame and all future cues while tuned away.
  useEffect(() => {
    const reduced = prefersReducedMotion();
    const timers: Array<() => void> = [];
    const at = (ms: number, run: () => void) => timers.push(showClock.after(run, ms));
    if (reduced) {
      part.current("film", showClock.now() - AD_MS);
      at(2500, () => done.current());
    } else {
      part.current("in", showClock.now());
      sfx.dial();
      at(SLATE_IN_MS, () => {
        part.current("film", showClock.now());
        sfx.ad(index, 0);
      });
      AD_AT.slice(1).forEach((start, i) =>
        at(SLATE_IN_MS + start, () => {
          sfx.ad(index, i + 1);
        }),
      );
      at(SLATE_IN_MS + AD_MS, () => {
        part.current("out", showClock.now());
        sfx.dial();
      });
      at(SLATE_IN_MS + AD_MS + SLATE_OUT_MS, () => done.current());
    }
    return () => timers.forEach(cancel => cancel());
  }, [index]);

  useEffect(() => {
    if (paused) return;
    const onKey = (event: KeyboardEvent) => {
      if (!event.repeat && (event.key === "Enter" || event.key === " ") && !onFocusedControl(event)) {
        event.preventDefault();
        done.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [index, paused]);

  const sponsor = sponsors[index % sponsors.length];
  return (
    <div className="controls controls--skip" onClick={onDone}>
      <p className="sr-only" role="status">
        A word from our sponsor: {sponsor?.brand}, {sponsor?.what}. “{sponsor?.line}” {sponsor?.price}.
      </p>
    </div>
  );
}
