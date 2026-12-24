import type { AnswerRecord } from "./types";

export const SHOT_CLOCK_SECONDS = 10;

/** 1x normally, 1.5x from a run of three, 2x from a run of five. */
export function streakMultiplier(streak: number): number {
  if (streak >= 5) return 2;
  if (streak >= 3) return 1.5;
  return 1;
}

/** The round's stakes, plus up to 50% for answering fast, all scaled by the streak. */
export function pointsFor(base: number, secondsLeft: number | null, streak: number): number {
  const speed = secondsLeft === null ? 0 : Math.max(0, Math.min(1, secondsLeft / SHOT_CLOCK_SECONDS));
  const earned = (base + base * 0.5 * speed) * streakMultiplier(streak);
  return Math.round(earned / 5) * 5;
}

export function currentStreak(answers: AnswerRecord[]): number {
  let streak = 0;
  for (let i = answers.length - 1; i >= 0 && answers[i]?.isCorrect; i--) streak++;
  return streak;
}

export function summarize(answers: AnswerRecord[], total: number) {
  let best = 0;
  let run = 0;
  let score = 0;
  let correct = 0;
  for (const answer of answers) {
    score += answer.points;
    if (answer.isCorrect) {
      correct++;
      run++;
      best = Math.max(best, run);
    } else {
      run = 0;
    }
  }
  return {
    score,
    correct,
    total,
    bestStreak: best,
    percent: total === 0 ? 0 : Math.round((correct / total) * 100),
  };
}

export interface Rating {
  headline: string;
  note: string;
  tier: 0 | 1 | 2 | 3;
}

/** The verdict from the network. */
export function ratingFor(percent: number): Rating {
  if (percent === 100) return { headline: "Picked up for ten seasons", note: "Wick wants a rematch. Your crew wants breakfast.", tier: 3 };
  if (percent >= 70) return { headline: "Renewed for another season", note: "Ares Station called. You start as their boss today.", tier: 2 };
  if (percent >= 40) return { headline: "Moved to the late-night slot", note: "Night shift loved you. Meet them on Mars.", tier: 1 };
  if (percent > 0) return { headline: "Cancelled, with a cult following", note: "Wick still saved you a seat at breakfast.", tier: 0 };
  return { headline: "Pulled after the pilot", note: "Good news. Your job on Mars is still open.", tier: 0 };
}
