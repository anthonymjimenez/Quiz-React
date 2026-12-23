export interface Look {
  a: string;
  b: string;
  deep: string;
  pattern: "rings" | "rays" | "stripes" | "checks";
}

export interface Question {
  id: string;
  prompt: string;
  correct: string;
  /** Shuffled once when the show starts, so answers never move mid-round. */
  options: string[];
  /** The round's stakes, before speed and streak bonuses. */
  points: number;
  look: Look;
}

export interface AnswerRecord {
  questionId: string;
  given: string | null;
  isCorrect: boolean;
  points: number;
}

export type Beat = "asking" | "revealed";

export interface PlayingState {
  phase: "playing";
  shotClock: boolean;
  questions: Question[];
  index: number;
  answers: AnswerRecord[];
  beat: Beat;
}

export interface ResultsState {
  phase: "results";
  shotClock: boolean;
  questions: Question[];
  answers: AnswerRecord[];
}

export type GameState =
  | { phase: "setup" }
  | { phase: "opening"; shotClock: boolean; questions: Question[] }
  | PlayingState
  | ResultsState
  | { phase: "credits" };

export type Phase = GameState["phase"];

export type GameAction =
  | { type: "START"; shotClock: boolean; questions: Question[] }
  | { type: "OPENED" }
  | { type: "ANSWER"; given: string; secondsLeft: number | null }
  | { type: "TIMEOUT" }
  | { type: "NEXT" }
  | { type: "CREDITS" }
  | { type: "LEAVE" };
