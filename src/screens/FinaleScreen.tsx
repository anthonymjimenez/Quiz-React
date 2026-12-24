import { useEffect, useRef, useState } from "react";
import { sfx } from "../audio/sfx";
import { ratingFor, summarize } from "../game/scoring";
import type { ResultsState } from "../game/types";
import { prefersReducedMotion } from "../tv/reducedMotion";

type Step = "drumroll" | "counting" | "verdict";

const DRUMROLL_MS = 500;
const COUNT_MS = 1000;
/** Long enough to enjoy the verdict, then the credits keep things moving. */
const CREDITS_AFTER_MS = 5000;

export function FinaleScreen({
  state,
  power,
  onRevealed,
  onFinished,
}: {
  state: ResultsState;
  power: boolean;
  onRevealed: () => void;
  onFinished: () => void;
}) {
  const summary = summarize(state.answers, state.questions.length);
  const rating = ratingFor(summary.percent);
  const [step, setStep] = useState<Step>(prefersReducedMotion() ? "verdict" : "drumroll");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const callbacks = useRef({ onRevealed, onFinished });
  callbacks.current = { onRevealed, onFinished };

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    if (step === "verdict") return;
    const count = setTimeout(() => setStep("counting"), DRUMROLL_MS);
    const verdict = setTimeout(() => setStep("verdict"), DRUMROLL_MS + COUNT_MS);
    return () => {
      clearTimeout(count);
      clearTimeout(verdict);
    };
    // Runs once, when the finale comes on.
  }, []);

  useEffect(() => {
    if (step !== "verdict") return;
    sfx.fanfare(rating.tier);
    callbacks.current.onRevealed();
  }, [step, rating.tier]);

  // The credits roll on by themselves. They wait if the set is off, and get their full hold when it comes back on.
  useEffect(() => {
    if (step !== "verdict" || !power) return;
    const next = setTimeout(() => callbacks.current.onFinished(), CREDITS_AFTER_MS);
    return () => clearTimeout(next);
  }, [step, power]);

  const revealed = step === "verdict";

  // The picture is drawn by the broadcast (scenes.ts): this keeps time, plays the fanfare, and says it aloud.
  return (
    <div className="controls">
      <h2 ref={headingRef} tabIndex={-1} className="sr-only">
        Final score: {summary.score} points, {summary.correct} of {summary.total} right.
      </h2>
      <p className="sr-only" aria-live="polite">
        {revealed ? `${rating.headline}. ${rating.note}` : ""}
      </p>
    </div>
  );
}
