import { shuffle } from "./shuffle";
import type { Look, Question } from "./types";

export const episodeTitle = "Live from Mars!";

/** Each round's colours, from the palette of The Last Dev Team on Mars. */
const looks: Record<string, Look> = {
  rust: { a: "#e2693a", b: "#f2a65a", deep: "#3a140a", pattern: "rings" },
  dome: { a: "#3fb6a8", b: "#f0c46a", deep: "#0d2a2c", pattern: "checks" },
  dusk: { a: "#8a5ad8", b: "#f08a5a", deep: "#1e1238", pattern: "rays" },
  pimm: { a: "#5fcf52", b: "#f5b301", deep: "#102a12", pattern: "stripes" },
  violet: { a: "#a5249b", b: "#e0206e", deep: "#33093f", pattern: "rings" },
  tangerine: { a: "#f26a1b", b: "#f5b301", deep: "#5c1e08", pattern: "rings" },
  magenta: { a: "#e0206e", b: "#f26a1b", deep: "#4d0a33", pattern: "rays" },
};

export const titleLook = looks.rust as Look;
export const finaleLook = looks.tangerine as Look;

type Authored = Omit<Question, "id" | "options" | "look"> & { wrongAnswers: [string, string, string]; look: keyof typeof looks };

/** Space, from easy to a little less easy. Few words each: read it at a glance, answer on instinct. */
const authored: Authored[] = [
  { prompt: "Which planet is the Red Planet?", correct: "Mars", wrongAnswers: ["Venus", "Jupiter", "Mercury"], points: 100, look: "rust" },
  { prompt: "How many moons does Mars have?", correct: "Two", wrongAnswers: ["None", "One", "Twelve"], points: 200, look: "dome" },
  { prompt: "Tallest volcano in the solar system?", correct: "Olympus Mons", wrongAnswers: ["Mount Everest", "Mount Fuji", "Vesuvius"], points: 300, look: "dusk" },
  { prompt: "NASA’s rover that landed in 2012?", correct: "Curiosity", wrongAnswers: ["Voyager", "Hubble", "Apollo"], points: 500, look: "pimm" },
];

const encore: Authored[] = [
  { prompt: "Which star lights up Ares Station?", correct: "The Sun", wrongAnswers: ["Sirius", "Polaris", "Vega"], points: 100, look: "dome" },
  { prompt: "Which planet has the famous rings?", correct: "Saturn", wrongAnswers: ["Mars", "Mercury", "Earth"], points: 200, look: "tangerine" },
  { prompt: "Which of these is a moon of Mars?", correct: "Phobos", wrongAnswers: ["Europa", "Titan", "Io"], points: 300, look: "violet" },
  { prompt: "What gives Martian dust its red hue?", correct: "Iron oxide", wrongAnswers: ["Gold", "Copper", "Sulfur"], points: 500, look: "magenta" },
];

/** One station break, at the halfway mark, so the commercial gets room to breathe. */
export const BREAKS_AFTER_ROUND = [2];

/** A fresh running order for the answers. The questions themselves are always in this order. */
export function prepareEpisode(episode = 0): Question[] {
  return (episode % 2 ? encore : authored).map(({ wrongAnswers, look, ...question }, i) => ({
    ...question,
    id: `q${i + 1}`,
    look: looks[look] as Look,
    options: shuffle([question.correct, ...wrongAnswers]),
  }));
}

/** Products from the habitat of The Last Dev Team on Mars, as the commercials sell them. */
export const sponsors = [
  { id: "rover", brand: "Trundle Rover", what: "Six-Wheel Family Rover", line: "Goes where the road isn’t.", price: "Only 2,999 credits" },
  { id: "toast", brand: "Toast-O-Matic", what: "Habitat Toaster", line: "Now detects bread. Mostly.", price: "Just 49 credits" },
  { id: "perk", brand: "Percolux", what: "Low-Gravity Coffee Maker", line: "Error-free coffee.* (*Almost.)", price: "Only 79 credits" },
];

export type Station = { number: number | "U"; title: string; glow: string } & (
  | { kind: "weather" | "show" | "camera" | "wire" | "trailer" }
  | { kind: "ad"; sponsor: number }
);

export const stations: Station[] = [
  { number: 2, kind: "weather", title: "Dust report", glow: "#e07a3a" },
  { number: 4, kind: "show", title: "Pimm’s Quiz", glow: "#eb6f43" },
  { number: 5, kind: "camera", title: "Habitat CCTV", glow: "#60b8a4" },
  { number: 7, kind: "ad", sponsor: 0, title: "Trundle Motors", glow: "#ed9349" },
  { number: 9, kind: "wire", title: "Perfect AI", glow: "#ad98ef" },
  { number: 11, kind: "ad", sponsor: 1, title: "Toast-O-Matic", glow: "#ffb454" },
  { number: 13, kind: "ad", sponsor: 2, title: "Percolux", glow: "#ff8253" },
  { number: "U", kind: "trailer", title: "Ares recruitment", glow: "#ef673a" },
];

export const SHOW_STATION = stations.findIndex((station) => station.kind === "show");
