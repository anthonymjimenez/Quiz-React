import { useEffect, useRef } from "react";
import { sfx } from "../audio/sfx";
import { currentStreak, streakMultiplier } from "../game/scoring";
import type { PlayingState, Question } from "../game/types";
import { prefersReducedMotion } from "../tv/reducedMotion";
import { Ground } from "./Ground";
import { lookStyle } from "./TitleCard";

/** Enter and Space belong to whatever control has focus. A used answer button no longer counts. */
export const onFocusedControl = (event: KeyboardEvent) =>
  event.target instanceof Element && Boolean(event.target.closest("button:not(.answer), a, input"));

function Answer({
  option,
  index,
  question,
  state,
  onChoose,
}: {
  option: string;
  index: number;
  question: Question;
  state: PlayingState;
  onChoose: (option: string) => void;
}) {
  const record = state.beat === "revealed" ? state.answers.at(-1) : undefined;
  let look = "idle";
  if (record) {
    if (option === question.correct) look = "correct";
    else if (record.given === option) look = "wrong";
    else look = "out";
  }

  return (
    <li>
      <button type="button" className={`answer answer--${look}`} style={{ "--i": index } as React.CSSProperties} disabled={state.beat !== "asking"} onClick={() => onChoose(option)}>
        <span className="answer__num" aria-hidden="true">
          {look === "correct" ? "✓" : look === "wrong" ? "✕" : index + 1}
        </span>
        <span className="answer__text">{option}</span>
      </button>
    </li>
  );
}

/** The set reacts to the answer: spinning up when you're right, all but stalling when you're wrong. */
function useGroundReaction(container: React.RefObject<HTMLDivElement | null>, reaction: string) {
  useEffect(() => {
    const art = container.current?.querySelector(".ground__art");
    if (!art || prefersReducedMotion()) return;
    const rate = reaction === "right" ? 6 : reaction === "wrong" ? 0.12 : 1;
    art.getAnimations().forEach((animation) => animation.updatePlaybackRate(rate));
  }, [container, reaction]);
}

export function QuestionScreen({
  state,
  paused,
  onChoose,
  onAdvance,
}: {
  state: PlayingState;
  paused: boolean;
  onChoose: (option: string) => void;
  onAdvance: () => void;
}) {
  const { questions, index, beat, answers } = state;
  const question = questions[index];
  const root = useRef<HTMLDivElement>(null);
  const promptRef = useRef<HTMLHeadingElement>(null);
  const last = beat === "revealed" ? answers.at(-1) : undefined;
  const revealKey = last ? answers.length : 0;
  const reaction = last ? (last.isCorrect ? "right" : "wrong") : "none";
  useGroundReaction(root, reaction);

  useEffect(() => {
    if (!revealKey || !last) return;
    if (last.isCorrect) sfx.correct(currentStreak(answers));
    else if (last.given === null) sfx.timeUp();
    else sfx.wrong();
    // One reaction per answer, so this depends only on the answer itself.
  }, [revealKey]);

  // New question: bring keyboard and screen-reader focus to it.
  useEffect(() => {
    promptRef.current?.focus({ preventScroll: true });
    root.current?.scrollTo({ top: 0 });
  }, [question?.id]);

  // Number keys answer. During the reaction, Enter or Space moves straight on.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // A held key repeats, and must not answer one question after another.
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || !question || paused) return;
      if (beat === "revealed") {
        if ((event.key === "Enter" || event.key === " ") && !onFocusedControl(event)) {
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
  }, [beat, question, paused, onChoose, onAdvance]);

  if (!question) return null;

  const isFinal = index + 1 === questions.length;
  const multiplier = streakMultiplier(currentStreak(answers) + 1);
  const announcement = last
    ? last.isCorrect
      ? `Correct. Plus ${last.points} points.`
      : `${last.given === null ? "Time’s up." : "Wrong."} The answer is ${question.correct}.`
    : "";

  return (
    <div
      ref={root}
      className="picture__scroll on-air"
      style={lookStyle(question.look)}
      data-pattern={question.look.pattern}
      data-reaction={reaction}
      onClick={() => {
        if (beat === "revealed") onAdvance();
      }}
    >
      <Ground />
      <div className="quiz" data-beat={beat}>
        <div key={question.id} className="quiz__plate">
          <header className="quiz__head">
            <span>
              {index + 1}/{questions.length}
            </span>
            <ol className="ticks" aria-hidden="true">
              {questions.map((item, i) => {
                const answer = answers[i];
                return <li key={item.id} className={answer ? (answer.isCorrect ? "tick--hit" : "tick--miss") : i === index ? "tick--now" : ""} />;
              })}
            </ol>
            <span>
              {isFinal ? "Grand prize · " : ""}
              {question.points}
              {multiplier > 1 ? ` ×${multiplier}` : ""}
            </span>
          </header>
          <h2 ref={promptRef} tabIndex={-1} className="prompt">
            {question.prompt}
          </h2>
          {last && (
            <p className={`stamp stamp--${last.isCorrect ? "right" : "wrong"}`} aria-hidden="true">
              {last.isCorrect ? `+${last.points}` : last.given === null ? "Time!" : "Nope!"}
            </p>
          )}
        </div>

        <ol key={`answers-${question.id}`} className="answers">
          {question.options.map((option, i) => (
            <Answer key={option} option={option} index={i} question={question} state={state} onChoose={onChoose} />
          ))}
        </ol>

        <p className="sr-only" role="status">
          {announcement}
        </p>
      </div>
    </div>
  );
}
