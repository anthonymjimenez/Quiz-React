import { showClock } from "../game/timeline";
import { useEffect, useRef, useState } from "react";
import { sfx } from "../audio/sfx";
import { studioLayout } from "../broadcast/studio";
import type { PlayingState } from "../game/types";
import { prefersReducedMotion } from "../tv/reducedMotion";

type Stage = "asking" | "locked" | "verdict";

/** After a miss, how long before the right answer lights up. */
export const LATE_REVEAL_MS = 700;

/** Enter and Space belong to whatever control has focus. A used answer button no longer counts. */
export const onFocusedControl = (event: KeyboardEvent) =>
  event.target instanceof Element && Boolean(event.target.closest("button:not(.hit), a, input"));

/**
 * The question's controls. What you see is drawn by the studio camera
 * (broadcast/studio.ts); over each lamp window lies an invisible button, placed
 * from the same layout, so pointer, keyboard and screen reader all work as
 * they would on any page. The window under the pointer or focus lights up.
 */
export function QuestionScreen({
  state,
  stage,
  paused,
  onChoose,
  onAdvance,
  onFocusOption,
}: {
  state: PlayingState;
  stage: Stage;
  paused: boolean;
  onChoose: (option: string) => void;
  onAdvance: () => void;
  onFocusOption: (index: number | null) => void;
}) {
  const { questions, index, beat, answers } = state;
  const question = questions[index];
  const root = useRef<HTMLDivElement>(null);
  const promptRef = useRef<HTMLHeadingElement>(null);
  const [aspect, setAspect] = useState(4 / 3);
  const last = beat === "revealed" ? answers.at(-1) : undefined;
  const verdict = stage === "verdict" && last;

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const box = entry?.contentRect;
      if (box && box.width && box.height) setAspect(box.width / box.height);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // After a miss, the right answer lights up a beat later, with a chime.
  const missed = verdict && !last.isCorrect;
  useEffect(() => {
    if (!missed || prefersReducedMotion()) return;
    const timer = showClock.after(() => sfx.reveal(), LATE_REVEAL_MS);
    return () => timer();
  }, [missed]);

  // New question: bring keyboard and screen-reader focus to it.
  useEffect(() => {
    if (paused || document.activeElement?.closest(".dial")) return;
    promptRef.current?.focus({ preventScroll: true });
    onFocusOption(null);
  }, [question?.id, onFocusOption, paused]);

  // Number keys answer. Once the verdict is in, Enter or Space moves straight on.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || !question || paused) return;
      if (beat === "revealed") {
        if (stage === "verdict" && (event.key === "Enter" || event.key === " ") && !onFocusedControl(event)) {
          event.preventDefault();
          onAdvance();
        }
        return;
      }
      const option = question.options[Number(event.key) - 1];
      if (option) onChoose(option);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [beat, stage, question, paused, onChoose, onAdvance]);

  if (!question) return null;

  // The camera's layout, in percentages of the picture.
  const w = 1000;
  const h = w / aspect;
  const layout = studioLayout(w, h);
  const hitPadding = layout.gap / 2;
  const announcement = verdict
    ? last.isCorrect
      ? `Correct. Plus ${last.points} points.`
      : `${last.given === null ? "Time’s up." : "Wrong."} The answer is ${question.correct}.`
    : stage === "locked"
      ? "Locked in."
      : "";

  return (
    <div
      ref={root}
      className="controls"
      inert={paused}
      hidden={paused}
      onClick={() => {
        if (stage === "verdict") onAdvance();
      }}
    >
      <h2 ref={promptRef} tabIndex={-1} className="sr-only">
        Round {index + 1} of {questions.length}, for {question.points} points. {question.prompt}
      </h2>
      <ol className="controls__answers">
        {question.options.map((option, i) => {
          const r = layout.answers[i];
          if (!r) return null;
          return (
            <li key={option}>
              <button
                type="button"
                className="hit"
                style={{ left: `${(r.x / w) * 100}%`, top: `${((r.y - hitPadding) / h) * 100}%`, width: `${(r.w / w) * 100}%`, height: `${((r.h + layout.gap) / h) * 100}%` }}
                disabled={beat !== "asking" || paused}
                aria-label={`${i + 1}: ${option}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onChoose(option);
                }}
                onPointerEnter={() => beat === "asking" && onFocusOption(i)}
                onPointerLeave={() => onFocusOption(null)}
                onFocus={() => onFocusOption(i)}
                onBlur={() => onFocusOption(null)}
              />
            </li>
          );
        })}
      </ol>
      <p className="sr-only" role="status">
        {announcement}
      </p>
    </div>
  );
}
