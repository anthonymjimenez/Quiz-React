import { portfolio } from "../content/portfolio";
import { shuffle } from "./shuffle";
import type { Look, Question } from "./types";

export const episodeTitle = "Who Really Invented That?";

const looks: Record<string, Look> = {
  tangerine: { a: "#f26a1b", b: "#f5b301", deep: "#5c1e08", pattern: "rings" },
  teal: { a: "#00a39b", b: "#1f4fbf", deep: "#0a2450", pattern: "checks" },
  magenta: { a: "#e0206e", b: "#f26a1b", deep: "#4d0a33", pattern: "rays" },
  mustard: { a: "#e3a400", b: "#7f9a10", deep: "#2e3a06", pattern: "stripes" },
  cobalt: { a: "#1f4fbf", b: "#1fb6c9", deep: "#0b1f5c", pattern: "rays" },
  violet: { a: "#a5249b", b: "#e0206e", deep: "#33093f", pattern: "rings" },
  avocado: { a: "#6f9a12", b: "#e3a400", deep: "#26380a", pattern: "checks" },
};

export const titleLook = looks.magenta as Look;
export const finaleLook = looks.tangerine as Look;

type Authored = Omit<Question, "id" | "options" | "look"> & { wrongAnswers: [string, string, string]; look: keyof typeof looks };

/** Few words each: you should be able to read one at a glance and answer on instinct. */
const authored: Authored[] = [
  { prompt: "Engelbart’s 1968 demo debuted the…", correct: "Mouse", wrongAnswers: ["Calculator", "Floppy disk", "Laser printer"], points: 100, look: "teal" },
  { prompt: "Neue Haas Grotesk became…", correct: "Helvetica", wrongAnswers: ["Futura", "Univers", "Times"], points: 200, look: "mustard" },
  { prompt: "Who designed the Vertigo titles?", correct: "Saul Bass", wrongAnswers: ["Milton Glaser", "Paul Rand", "Massimo Vignelli"], points: 300, look: "violet" },
  { prompt: "Who led Apollo’s flight software?", correct: "Margaret Hamilton", wrongAnswers: ["Grace Hopper", "Katherine Johnson", "Ada Lovelace"], points: 300, look: "cobalt" },
  { prompt: "Harvard’s 1947 computer bug was a…", correct: "Moth", wrongAnswers: ["Cockroach", "Cricket", "Housefly"], points: 400, look: "avocado" },
  { prompt: "Grand prize: who built this show?", correct: portfolio.name, wrongAnswers: ["A very patient intern", "The Kwik-Brite Company", "A time traveler"], points: 500, look: "tangerine" },
];

/** Commercial breaks come after these rounds. */
export const BREAKS_AFTER_ROUND = [2, 4];

/** A fresh running order for the answers. The questions themselves are always in this order. */
export function prepareEpisode(): Question[] {
  return authored.map(({ wrongAnswers, look, ...question }, i) => ({
    ...question,
    id: `q${i + 1}`,
    look: looks[look] as Look,
    options: shuffle([question.correct, ...wrongAnswers]),
  }));
}

/** Invented products, from commercials that never aired. */
export const sponsors = [
  { id: "kwik", brand: "Kwik-Brite", what: "Tooth Powder", line: "Smile like you knew it all along.", price: "Only 29¢" },
  { id: "dandy", brand: "Dandy-O", what: "Instant Breakfast", line: "Ready before you can say ‘Who knew?’", price: "New, from 19¢" },
  { id: "glo", brand: "Glo-Maid", what: "Floor Wax", line: "So bright, you can read the questions in it.", price: "Family size 49¢" },
];

export type Station =
  | { number: number | "U"; kind: "show" | "snow" | "bars" }
  | { number: number | "U"; kind: "ad"; sponsor: number };

/** The dial is a toy. The show is only on Channel 4, and Start always finds it. */
export const stations: Station[] = [
  { number: 2, kind: "snow" },
  { number: 4, kind: "show" },
  { number: 5, kind: "bars" },
  { number: 7, kind: "ad", sponsor: 0 },
  { number: 9, kind: "snow" },
  { number: 11, kind: "ad", sponsor: 1 },
  { number: 13, kind: "ad", sponsor: 2 },
  { number: "U", kind: "snow" },
];

export const SHOW_STATION = stations.findIndex((station) => station.kind === "show");
