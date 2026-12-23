import { useEffect, useRef, useState } from "react";
import { sfx } from "../audio/sfx";
import { finaleLook } from "../game/episode";
import { ratingFor, summarize } from "../game/scoring";
import type { ResultsState } from "../game/types";
import { prefersReducedMotion } from "../tv/reducedMotion";
import { Ground } from "./Ground";
import { lookStyle } from "./TitleCard";
import { useCountUp } from "./useCountUp";

type Step = "drumroll" | "counting" | "verdict";

const DRUMROLL_MS = 500;
const COUNT_MS = 1000;
/** Long enough to enjoy the verdict, then the credits keep things moving. */
const CREDITS_AFTER_MS = 6500;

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
  const shownScore = useCountUp(step === "drumroll" ? 0 : summary.score, step === "drumroll" ? 0 : COUNT_MS);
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

  // The credits wait if the set is off, and get their full hold when it comes back on.
  useEffect(() => {
    if (step !== "verdict" || !power || prefersReducedMotion()) return;
    const next = setTimeout(() => callbacks.current.onFinished(), CREDITS_AFTER_MS);
    return () => clearTimeout(next);
  }, [step, power]);

  const revealed = step === "verdict";

  return (
    <div className="picture__scroll on-air" style={lookStyle(finaleLook)} data-pattern="rays">
      <Ground />
      <div className="finale" data-step={step}>
        <div className="finale__plate">
          <h2 ref={headingRef} tabIndex={-1} className="finale__kicker">
            Final score
          </h2>
          <p className="finale__score">
            {shownScore.toLocaleString("en-US")}
            <span className="sr-only"> points</span>
          </p>
          <p className="finale__stats">
            {summary.correct} of {summary.total} right
          </p>
        </div>
        <div className="finale__verdict" aria-live="polite">
          {revealed && (
            <>
              <p className="finale__headline">{rating.headline}</p>
              <p className="finale__note">{rating.note}</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
