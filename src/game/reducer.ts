import { currentStreak, pointsFor } from "./scoring";
import type { GameAction, GameState, PlayingState } from "./types";

export const initialState: GameState = { phase: "setup" };

/** Records the result of the current question. A null `given` means time ran out. */
function record(state: PlayingState, given: string | null, secondsLeft: number | null): PlayingState {
  const question = state.questions[state.index];
  if (!question) return state;
  const isCorrect = given === question.correct;
  const streak = currentStreak(state.answers) + 1;
  return {
    ...state,
    beat: "revealed",
    answers: [
      ...state.answers,
      {
        questionId: question.id,
        given,
        isCorrect,
        points: isCorrect ? pointsFor(question.points, secondsLeft, streak) : 0,
      },
    ],
  };
}

/**
 * Every episode begins in START with no answers, so nothing can leak from one
 * run into the next. Actions that don't fit the current phase or beat are
 * ignored, which makes double clicks and a clock expiring mid-click harmless.
 */
export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case "START":
      if (state.phase !== "setup" && state.phase !== "results" && state.phase !== "credits") return state;
      return { phase: "opening", shotClock: action.shotClock, questions: action.questions };

    case "OPENED":
      if (state.phase !== "opening") return state;
      return {
        phase: "playing",
        shotClock: state.shotClock,
        questions: state.questions,
        index: 0,
        answers: [],
        beat: "asking",
      };

    case "ANSWER":
      if (state.phase !== "playing" || state.beat !== "asking") return state;
      if (!state.questions[state.index]?.options.includes(action.given)) return state;
      return record(state, action.given, action.secondsLeft);

    case "TIMEOUT":
      if (state.phase !== "playing" || state.beat !== "asking") return state;
      return record(state, null, 0);

    case "NEXT":
      if (state.phase !== "playing" || state.beat !== "revealed") return state;
      if (state.index + 1 < state.questions.length) {
        return { ...state, index: state.index + 1, beat: "asking" };
      }
      return { phase: "results", shotClock: state.shotClock, questions: state.questions, answers: state.answers };

    case "CREDITS":
      return { phase: "credits" };

    case "LEAVE":
      return { phase: "setup" };
  }
}
