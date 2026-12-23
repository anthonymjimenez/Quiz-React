import { describe, expect, it } from "vitest";
import { CHANGES, tempo } from "../audio/music";
import { prepareEpisode, SHOW_STATION, stations } from "./episode";
import { gameReducer, initialState } from "./reducer";
import { pointsFor, ratingFor, summarize } from "./scoring";
import { shuffle } from "./shuffle";
import type { GameAction, GameState, PlayingState } from "./types";

const run = (state: GameState, ...actions: GameAction[]) => actions.reduce(gameReducer, state);

const startGame = (shotClock = true) =>
  run(initialState, { type: "START", shotClock, questions: prepareEpisode() }, { type: "OPENED" }) as PlayingState;

const answerRight = (state: GameState) => {
  if (state.phase !== "playing") return state;
  const given = state.questions[state.index]?.correct ?? "";
  return run(state, { type: "ANSWER", given, secondsLeft: 10 }, { type: "NEXT" });
};

describe("the episode", () => {
  it("has valid questions, with rising stakes", () => {
    const questions = prepareEpisode();
    expect(questions).toHaveLength(6);
    let stakes = 0;
    for (const question of questions) {
      expect(question.options).toHaveLength(4);
      expect(question.prompt.length).toBeLessThanOrEqual(40); // Readable at a glance.
      expect(new Set(question.options).size).toBe(4);
      expect(question.options).toContain(question.correct);
      expect(question.points).toBeGreaterThanOrEqual(stakes);
      stakes = question.points;
    }
  });

  it("has the show on exactly one channel", () => {
    expect(stations.filter((station) => station.kind === "show")).toHaveLength(1);
    expect(SHOW_STATION).toBeGreaterThanOrEqual(0);
  });
});

describe("game flow", () => {
  it("can't carry answers from an abandoned run into the next one", () => {
    let state: GameState = startGame();
    for (let i = 0; i < 3; i++) state = answerRight(state);
    state = gameReducer(state, { type: "LEAVE" });
    state = run(state, { type: "START", shotClock: true, questions: prepareEpisode() }, { type: "OPENED" });
    const total = (state as PlayingState).questions.length;
    for (let i = 0; i < total; i++) state = answerRight(state);

    expect(state.phase).toBe("results");
    if (state.phase !== "results") return;
    const summary = summarize(state.answers, state.questions.length);
    expect(summary.correct).toBe(total);
    expect(summary.percent).toBe(100);
  });

  it("reveals instantly, and ignores a second answer", () => {
    const game = startGame();
    const [first, second] = game.questions[0]?.options ?? [];
    const answered = gameReducer(game, { type: "ANSWER", given: first ?? "", secondsLeft: 10 });
    expect(answered).toMatchObject({ beat: "revealed" });
    expect(gameReducer(answered, { type: "ANSWER", given: second ?? "", secondsLeft: 10 })).toBe(answered);
  });

  it("ignores the clock expiring after an answer", () => {
    const game = startGame();
    const answered = gameReducer(game, { type: "ANSWER", given: game.questions[0]?.correct ?? "", secondsLeft: 1 });
    expect(gameReducer(answered, { type: "TIMEOUT" })).toBe(answered);
  });

  it("rejects answers that aren't options", () => {
    const state = startGame();
    expect(gameReducer(state, { type: "ANSWER", given: "hacked", secondsLeft: 1 })).toBe(state);
  });

  it("records a timeout as a wrong answer with no points", () => {
    const state = gameReducer(startGame(), { type: "TIMEOUT" }) as PlayingState;
    expect(state.beat).toBe("revealed");
    expect(state.answers[0]).toMatchObject({ given: null, isCorrect: false, points: 0 });
  });

  it("can reach the credits from anywhere, and replay from them", () => {
    const credits = gameReducer(startGame(), { type: "CREDITS" });
    expect(credits).toEqual({ phase: "credits" });
    expect(gameReducer(credits, { type: "START", shotClock: false, questions: prepareEpisode() }).phase).toBe("opening");
  });

  it("remembers the clock setting through the opening", () => {
    expect(startGame(false).shotClock).toBe(false);
  });
});

describe("the soundtrack", () => {
  it("has a complete score: four bass notes and eight steps of tune in every bar", () => {
    for (const bar of CHANGES) {
      expect(bar.bass).toHaveLength(4);
      expect(bar.tune).toHaveLength(8);
    }
  });

  it("picks up speed as the rounds go by", () => {
    expect(tempo("quiz", 5)).toBeGreaterThan(tempo("quiz", 1));
    expect(tempo("final", 6)).toBeGreaterThan(tempo("quiz", 5));
  });
});

describe("scoring", () => {
  it("rounds the percentage", () => {
    const mk = (isCorrect: boolean) => ({ questionId: "", given: "", isCorrect, points: isCorrect ? 100 : 0 });
    expect(summarize([mk(true), mk(false)], 3).percent).toBe(33);
    expect(summarize([], 0).percent).toBe(0);
  });

  it("tracks the best streak across a miss", () => {
    const mk = (isCorrect: boolean) => ({ questionId: "", given: "", isCorrect, points: 0 });
    expect(summarize([mk(true), mk(true), mk(false), mk(true)], 4).bestStreak).toBe(2);
  });

  it("rewards stakes, speed and streaks", () => {
    expect(pointsFor(100, null, 1)).toBe(100);
    expect(pointsFor(100, 10, 1)).toBe(150);
    expect(pointsFor(300, 0, 1)).toBe(300);
    expect(pointsFor(100, null, 3)).toBe(150);
    expect(pointsFor(100, null, 5)).toBe(200);
  });

  it("gives every score a rating", () => {
    expect(ratingFor(100).tier).toBe(3);
    expect(ratingFor(0).headline).toMatch(/pilot/);
  });
});

describe("shuffle", () => {
  it("keeps every item and leaves the input alone", () => {
    const input = [1, 2, 3, 4];
    const output = shuffle(input);
    expect([...output].sort()).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4]);
  });
});
