import { prefersReducedMotion } from "../tv/reducedMotion";
import type { AnswerRecord, Question } from "../game/types";
import { blend, bulbFrame, cached, clamp, type Ctx, easeInOut, easeOut, fit, fitLines, light, rand, type Rect, rgba, rr, SANS, type Scene, settle, SHOW, wrap } from "./paint";
import type { ArtName } from "./art";
import { type ContestantState, drawContestant } from "./contestants";
import { bubble, drawPimm, type PimmMood, pimmLine } from "./host";
import { drawSet, floorGlow, type LightingCue } from "./set";

export type Stage = "asking" | "locked" | "verdict";

export interface StudioShot {
  question: Question;
  round: number;
  rounds: number;
  answers: AnswerRecord[];
  stage: Stage;
  /** When the current stage began (performance.now()). */
  stageAt: number;
  /** When this question came up. */
  shownAt: number;
  /** The option under the keyboard or pointer, if any. */
  focus: number | null;
  multiplier: number;
  /** After a miss, how long before the right answer lights up, in ms. */
  lateMs: number;
}

export type { Rect };

/** Where the board and its four lamp windows are, in camera pixels. */
export function studioLayout(w: number, h: number) {
  const tall = h > w * 1.06;
  const short = tall && h < w * 1.5;
  const board: Rect = tall
    ? { x: w * .05, y: h * .08, w: w * .9, h: h * (short ? .60 : .56) }
    : { x: w * .105, y: h * .09, w: w * .79, h: h * .523 };
  const pad = Math.min(board.w * .031, h * .024);
  const glass: Rect = { x: board.x + pad, y: board.y + pad, w: board.w - pad * 2, h: board.h * (tall ? .27 : .32) };
  const top = glass.y + glass.h + pad * 0.9;
  const bottom = board.y + board.h - pad;
  const gap = pad * 0.64;
  const answers: Rect[] = [];
  for (let i = 0; i < 4; i++) {
    if (tall) {
      const rowH = (bottom - top - gap * 3) / 4;
      answers.push({ x: glass.x, y: top + i * (rowH + gap), w: glass.w, h: rowH });
    } else {
      const colW = (glass.w - gap) / 2;
      const rowH = (bottom - top - gap) / 2;
      answers.push({ x: glass.x + (i % 2) * (colW + gap), y: top + Math.floor(i / 2) * (rowH + gap), w: colW, h: rowH });
    }
  }
  return { board, glass, answers, tall, gap };
}

/** The board's hardware: a chrome frame around a deep, dark glass panel. Painted once per round. */
function boardFrame(ctx: Ctx, r: Rect, deep: string) {
  const bevel = Math.max(4, r.w * 0.012);
  const chrome = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  chrome.addColorStop(0, "#f4f1ea");
  chrome.addColorStop(0.08, "#8c8880");
  chrome.addColorStop(0.5, "#d9d5cc");
  chrome.addColorStop(0.92, "#5e5a53");
  chrome.addColorStop(1, "#c4c0b7");
  rr(ctx, r.x - bevel, r.y - bevel, r.w + bevel * 2, r.h + bevel * 2, bevel * 2.5);
  ctx.fillStyle = chrome;
  ctx.fill();
  const panel = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  panel.addColorStop(0, blend(deep, "#000000", 0.35));
  panel.addColorStop(1, blend(deep, "#000000", 0.7));
  rr(ctx, r.x, r.y, r.w, r.h, bevel * 1.6);
  ctx.fillStyle = panel;
  ctx.fill();
}

type Look = "idle" | "focus" | "dim" | "locked" | "correct" | "wrong" | "late" | "out";

const WINDOW: Record<Look, { fill: [string, string]; text: string; tile: string | null; glow: string | null; strength: number }> = {
  idle: { fill: ["#fff7e4", "#ead8b2"], text: "#1d140b", tile: null, glow: "#ffe9c0", strength: 0.18 },
  focus: { fill: ["#ffffff", "#fff0cf"], text: "#1d140b", tile: null, glow: "#fff1d0", strength: 0.42 },
  dim: { fill: ["#5a4c3c", "#3c3227"], text: "#b9aa92", tile: "#4a4036", glow: null, strength: 0 },
  out: { fill: ["#2a231c", "#1d1813"], text: "#7c7160", tile: "#2f2821", glow: null, strength: 0 },
  locked: { fill: ["#ffe08a", "#ffb52e"], text: "#2a1600", tile: "#2a1600", glow: "#ffc247", strength: 0.75 },
  correct: { fill: ["#d6ffc4", "#6fe35a"], text: "#08240b", tile: "#08240b", glow: "#7dff6a", strength: 0.9 },
  late: { fill: ["#d6ffc4", "#6fe35a"], text: "#08240b", tile: "#08240b", glow: "#7dff6a", strength: 0.6 },
  wrong: { fill: ["#ff8a6e", "#d42a14"], text: "#fff6ee", tile: "#fff6ee", glow: "#ff4a2e", strength: 0.55 },
};

function lookFor(option: string, i: number, shot: StudioShot, now: number): Look {
  const last = shot.stage === "asking" ? undefined : shot.answers.at(-1);
  if (!last) return shot.focus === i ? "focus" : "idle";
  if (shot.stage === "locked") return option === last.given ? "locked" : "dim";
  if (option === last.given) return last.isCorrect ? "correct" : "wrong";
  if (option === shot.question.correct) return now - shot.stageAt > shot.lateMs ? "late" : "dim";
  return "out";
}

/**
 * One type size for all four answers, as a board would set them: the largest at
 * which every answer fits its window, on two lines if it must.
 */
function answerSize(ctx: Ctx, options: string[], rects: Rect[]): number {
  let size = Infinity;
  options.forEach((option, i) => {
    const r = rects[i];
    if (!r) return;
    const room = r.w - r.h * 0.62 - r.h * 0.55;
    const oneLine = fit(ctx, option, (s) => `700 ${s}px ${SANS}`, room, Math.round(r.h * 0.5), 9);
    const twoLines = fitLines(ctx, option, (s) => `700 ${s}px ${SANS}`, room, 2, Math.round(r.h * 0.36), 9).size;
    size = Math.min(size, Math.max(oneLine, twoLines));
  });
  return Number.isFinite(size) ? size : 12;
}

function lampWindow(ctx: Ctx, r: Rect, label: string, number: number, look: Look, tint: string, t: number, tall: boolean, size: number) {
  const style = WINDOW[look];
  const radius = Math.min(r.h * 0.18, 7);
  // The light behind the frosted glass spills out around it.
  if (style.glow) light(ctx, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.6, style.glow, style.strength * 0.6);
  const fill = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  fill.addColorStop(0, style.fill[0]);
  fill.addColorStop(1, style.fill[1]);
  rr(ctx, r.x, r.y, r.w, r.h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  // The lamp behind is brightest in the middle of the glass.
  if (style.glow) {
    const hot = ctx.createRadialGradient(r.x + r.w * 0.45, r.y + r.h * 0.45, 0, r.x + r.w * 0.45, r.y + r.h * 0.45, r.w * 0.55);
    hot.addColorStop(0, "rgba(255,255,255,0.45)");
    hot.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = hot;
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // The number tile.
  const tile = r.h * 0.62;
  const tx = r.x + r.h * 0.19;
  const ty = r.y + (r.h - tile) / 2;
  rr(ctx, tx, ty, tile, tile, tile * 0.2);
  ctx.fillStyle = style.tile ?? tint;
  ctx.fill();
  ctx.fillStyle = look === "dim" || look === "out" ? "#8a7e6c" : style.tile ? style.fill[0] : "#fff8e8";
  ctx.font = `900 ${Math.round(tile * 0.68)}px ${SHOW}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const mark = look === "correct" || look === "late" ? "✓" : look === "wrong" ? "✕" : String(number);
  ctx.fillText(mark, tx + tile / 2, ty + tile / 2 + 1);

  // The answer.
  ctx.textAlign = "left";
  ctx.fillStyle = style.text;
  void tall;
  ctx.font = `700 ${size}px ${SANS}`;
  const room = r.w - tile - r.h * 0.55;
  const lines = ctx.measureText(label).width <= room ? [label] : wrap(ctx, label, room).slice(0, 2);
  lines.forEach((line, k) => {
    const ly = r.y + r.h / 2 + 1 + (k - (lines.length - 1) / 2) * size * 1.05;
    ctx.fillText(line, tx + tile + r.h * 0.22, ly);
    if (look === "wrong") ctx.fillRect(tx + tile + r.h * 0.22, ly, ctx.measureText(line).width, Math.max(1.5, size * 0.08));
  });
  // Bulbs round a window that's in play.
  if (look === "locked" || look === "correct" || look === "wrong" || look === "late") {
    const chase = Math.floor(t * 9);
    const level = (i: number) =>
      look === "locked" ? ((i + chase) % 3 === 0 ? 1 : 0.25) : look === "wrong" ? Math.max(0, 0.8 - t * 1.6) * (rand(i) > 0.4 ? 1 : 0.3) : 0.55 + 0.45 * (Math.floor(t * 3) % 2);
    bulbFrame(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 11, 1.5, level, look === "wrong" ? "#ff8a6e" : look === "locked" ? "#ffd68a" : "#c8ffb0");
  }
}

/**
 * A contestant at a podium, facing the camera: a character from the game, standing
 * behind a curved podium with their name lit on the front and a lamp ring that lights
 * with the verdict. They react: a hop for a win, a sag for a loss.
 */
function podium(ctx: Ctx, x: number, floor: number, width: number, sprite: ArtName, name: string, tint: string, lamp: string | null, state: ContestantState, since: number, t: number, lean: number) {
  drawContestant(ctx, sprite, x, floor - width * 0.18, width * 2.05, state, since, t, lean);
  // The podium: a curved front in the show's colour, chrome top, a lit name plate.
  const top = floor - width * 0.46;
  const front = ctx.createLinearGradient(x - width / 2, 0, x + width / 2, 0);
  front.addColorStop(0, blend(tint, "#000000", 0.65));
  front.addColorStop(0.4, blend(tint, "#000000", 0.25));
  front.addColorStop(0.6, blend(tint, "#000000", 0.35));
  front.addColorStop(1, blend(tint, "#000000", 0.7));
  ctx.fillStyle = front;
  ctx.beginPath();
  ctx.moveTo(x - width / 2, top);
  ctx.lineTo(x + width / 2, top);
  ctx.lineTo(x + width * 0.42, floor);
  ctx.lineTo(x - width * 0.42, floor);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ece6da";
  rr(ctx, x - width / 2 - 3, top - 5, width + 6, 7, 3);
  ctx.fill();
  // The name plate.
  rr(ctx, x - width * 0.34, top + width * 0.1, width * 0.68, width * 0.17, 4);
  ctx.fillStyle = "#fff4dc";
  ctx.fill();
  ctx.fillStyle = "#2a140a";
  ctx.font = `900 ${Math.round(width * 0.11)}px ${SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(name, x, top + width * 0.185);
  // The lamp ring, lit with the verdict.
  ctx.strokeStyle = lamp ?? "rgba(255,240,220,0.18)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(x, top + width * 0.42, width * 0.12, width * 0.05, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (lamp) light(ctx, x, top + width * 0.42, width * 0.5, lamp, 0.8);
  // The buzzer on top: pressed down, and lit, when they buzz in.
  const pressed = state === "buzz" ? Math.max(0, Math.sin(clamp(since / 0.25) * Math.PI)) : 0;
  const lit = state === "buzz" ? 1 - clamp((since - 0.3) / 1.5) * 0.6 : 0;
  const bx = x + width * 0.3;
  const by = top - 5;
  ctx.fillStyle = "#1a1210";
  ctx.beginPath();
  ctx.ellipse(bx, by, width * 0.085, width * 0.028, 0, 0, Math.PI * 2);
  ctx.fill();
  const dome = ctx.createRadialGradient(bx - width * 0.02, by - width * 0.04, 1, bx, by, width * 0.08);
  dome.addColorStop(0, lit > 0 ? "#ffd0b0" : "#ff8a7a");
  dome.addColorStop(0.5, lit > 0 ? "#ff4a20" : "#c0281c");
  dome.addColorStop(1, "#5a0c08");
  ctx.fillStyle = dome;
  ctx.beginPath();
  ctx.ellipse(bx, by - 1, width * 0.07, width * (0.05 - pressed * 0.03), 0, Math.PI, 0);
  ctx.fill();
  if (lit > 0) light(ctx, bx, by - width * 0.02, width * 0.35, "#ff5a2a", 0.7 * lit);
}

export function studioScene(shot: StudioShot): Scene {
  const still = prefersReducedMotion();
  const { question } = shot;
  const { a, b, deep } = question.look;
  return {
    id: `studio-${question.id}`,
    draw(ctx, w, h, now) {
      if (still) now = Math.max(shot.shownAt,shot.stageAt) + 1700;
      const t = now / 1000;
      const since = (now - shot.stageAt) / 1000;
      const shown = (now - shot.shownAt) / 1000;
      const layout = studioLayout(w, h);
      const { board, glass, tall } = layout;
      const last = shot.stage === "asking" ? undefined : shot.answers.at(-1);
      const verdict = shot.stage === "verdict" && last ? (last.isCorrect ? "right" : "wrong") : null;
      const cue: LightingCue = shot.stage === "locked" ? "drumroll" : verdict === "right" ? "win" : verdict === "wrong" ? "lose" : "idle";
      const dip = shot.stage === "locked" ? clamp(since / 0.3) * 0.3 : verdict === "wrong" ? 0.25 * clamp(since / 0.8) : 0;
      const flash = verdict === "right" ? Math.max(0, 1 - since * 1.6) : 0;

      ctx.save();
      // The studio camera: drifting on its pedestal, pushing in for the drum roll,
      // jolting for a win, easing back out after a miss.
      let zoom = 1.01 + Math.sin(t * 0.11) * 0.005;
      if (shot.stage === "locked") zoom += 0.04 * easeInOut(since / 0.8);
      if (verdict === "right") zoom += 0.04 * (1 - easeOut(since / 1.2)) + 0.01 * Math.sin(since * 18) * Math.max(0, 1 - since * 2);
      if (verdict === "wrong") zoom += 0.04 * (1 - easeInOut(since / 1.6));
      const cy = board.y + board.h * 0.6;
      ctx.translate(w / 2 + Math.sin(t * 0.19) * 2, cy + Math.sin(t * 0.15) * 1.4);
      ctx.scale(zoom, zoom);
      ctx.translate(-w / 2, -cy);

      drawSet(ctx, w, h, { a, b, deep }, { cue, since, t });

      // The board, built into the wall, its bulbs playing the cue.
      ctx.drawImage(cached(`board-${question.id}-${w}x${h}`, w, h, (c) => boardFrame(c, board, deep)), 0, 0);
      const around = (i: number) => {
        const twinkle = 0.88 + 0.12 * Math.sin(t * 5.1 + i * 1.3);
        if (shot.stage === "locked") return (i + Math.floor(since * 14)) % 3 === 0 ? 1 : 0.2;
        if (verdict === "right") return since < 1.6 ? (Math.floor(since * 5) % 2 ? 1 : 0.3) : twinkle;
        if (verdict === "wrong") return Math.max(0.05, 0.9 - since * 1.2 - rand(i) * 0.5);
        return (i % 2 ? 0.95 : 0.45) * twinkle;
      };
      bulbFrame(ctx, board.x - 7, board.y - 7, board.w + 14, board.h + 14, tall ? 15 : 14, 2.3, around);

      // The show's name, in neon on the ceiling strip above the board, and the APPLAUSE sign.
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const signSize = Math.round(Math.min(h * 0.05, w * 0.062));
      ctx.font = `italic 900 ${signSize}px ${SHOW}`;
      const hum = 0.9 + 0.1 * Math.sin(t * 13) * Math.sin(t * 3.1);
      light(ctx, w * 0.3, h * 0.045, signSize * 2.4, "#ff5a3c", 0.3 * hum);
      ctx.fillStyle = blend("#ffb29a", "#fff4ee", hum);
      ctx.fillText("Pimm’s Quiz", w * 0.3, h * 0.045);
      const lit = verdict === "right" ? clamp(since / 0.15) * (since < 0.4 ? (Math.floor(since * 20) % 2 ? 1 : 0.4) : 1) : 0;
      const signW = w * (tall ? 0.27 : 0.19);
      const ax = w * 0.735 - signW / 2;
      const ay = h * 0.018;
      rr(ctx, ax, ay, signW, h * 0.052, 3);
      ctx.fillStyle = lit ? blend("#5a0e08", "#e0281a", lit) : "#2a0a06";
      ctx.fill();
      ctx.font = `900 ${Math.round(h * 0.03)}px ${SANS}`;
      ctx.fillStyle = lit ? "#fff3e6" : "#5a2a20";
      const streakNow = (() => {
        let n = 0;
        for (let i = shot.answers.length - 1; i >= 0 && shot.answers[i]?.isCorrect; i--) n++;
        return n;
      })();
      ctx.fillText(verdict === "right" && streakNow >= 3 ? "ENCORE!" : "APPLAUSE", w * 0.735, ay + h * 0.027, signW * 0.88);
      if (lit) light(ctx, w * 0.735, ay + h * 0.026, signW, "#ff3a22", lit * 0.8);

      // The question, on the board's upper glass.
      const enter = easeOut(shown / 0.6);
      ctx.save();
      ctx.globalAlpha = enter;
      rr(ctx, glass.x, glass.y, glass.w, glass.h, 6);
      const glassFill = ctx.createLinearGradient(0, glass.y, 0, glass.y + glass.h);
      glassFill.addColorStop(0, blend(deep, "#ffffff", 0.1));
      glassFill.addColorStop(1, blend(deep, "#000000", 0.2));
      ctx.fillStyle = glassFill;
      ctx.fill();
      ctx.strokeStyle = rgba(a, 0.8);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      const headSize = Math.max(9, Math.round(glass.h * (tall ? 0.13 : 0.15)));
      ctx.font = `italic 800 ${headSize}px ${SHOW}`;
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(255,246,221,0.85)";
      const headY = glass.y + headSize * 1.1;
      ctx.fillText(shot.round === shot.rounds ? "Final round" : `Round ${shot.round}`, glass.x + 10, headY);
      ctx.textAlign = "right";
      ctx.fillText(`${question.points}${shot.multiplier > 1 ? ` ×${shot.multiplier}` : ""}`, glass.x + glass.w - 10, headY);
      for (let i = 0; i < shot.rounds; i++) {
        const answer = i === shot.round - 1 && shot.stage !== "verdict" ? undefined : shot.answers[i];
        const color = answer ? (answer.isCorrect ? "#8dff6e" : "#ff5a3c") : i === shot.round - 1 ? "#fff6dd" : null;
        const lx = glass.x + glass.w / 2 + (i - (shot.rounds - 1) / 2) * headSize * 1.2;
        ctx.beginPath();
        ctx.arc(lx, headY, headSize * 0.28, 0, Math.PI * 2);
        ctx.fillStyle = color ?? "rgba(255,246,221,0.15)";
        ctx.fill();
        if (color) light(ctx, lx, headY, headSize, color, 0.4);
      }
      const { size, lines } = fitLines(ctx, question.prompt, (s) => `900 ${s}px ${SHOW}`, glass.w - 24, 2, Math.round(glass.h * (tall ? 0.3 : 0.34)), 10);
      ctx.font = `900 ${size}px ${SHOW}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      const lineH = size * 1.05;
      const blockTop = headY + headSize * 0.9 + (glass.y + glass.h - headY - headSize * 0.9 - lineH * lines.length) / 2 + size * 0.82;
      lines.forEach((line, i) => {
        ctx.fillStyle = rgba(a, 0.9);
        ctx.fillText(line, glass.x + 13, blockTop + i * lineH + 1.5);
        ctx.fillStyle = "#fff6dd";
        ctx.fillText(line, glass.x + 12, blockTop + i * lineH);
      });
      ctx.restore();

      // The four lamp windows.
      const typeSize = answerSize(ctx, question.options, layout.answers);
      layout.answers.forEach((r, i) => {
        const option = question.options[i];
        if (!option) return;
        const arrive = .4 + .6*easeOut((shown - i * .055) / .28);
        if (arrive <= 0) return;
        ctx.save();
        ctx.globalAlpha = arrive;
        ctx.translate(0, (1 - arrive) * 6);
        const look = lookFor(option, i, shot, now);
        lampWindow(ctx, r, option, i + 1, look, i % 2 ? b : a, look === "late" ? since - shot.lateMs / 1000 : since, tall, typeSize);
        ctx.restore();
      });

      // The verdict card, flipped up onto the board's corner.
      if (verdict && last) {
        const pop = settle(since / 0.45);
        const text = last.isCorrect ? `+${last.points}` : last.given === null ? "Time!" : "Nope!";
        const cw = glass.w * (tall ? 0.42 : 0.26);
        const ch = cw * 0.36;
        ctx.save();
        ctx.translate(glass.x + glass.w - cw * 0.45, glass.y + glass.h - ch * 0.2);
        ctx.rotate(-0.07);
        ctx.scale(pop, pop);
        rr(ctx, -cw / 2, -ch / 2, cw, ch, 5);
        ctx.fillStyle = last.isCorrect ? "#8dff6e" : "#e8361f";
        ctx.fill();
        ctx.strokeStyle = "#120b06";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = last.isCorrect ? "#08240b" : "#fff6ee";
        ctx.font = `900 ${Math.round(ch * 0.7)}px ${SHOW}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, 0, 2);
        ctx.restore();
      }

      // The board lights the floor in front of it.
      floorGlow(ctx, h, board, verdict === "right" ? "#7dff6a" : verdict === "wrong" ? "#ff5a3c" : a, 1);

      // The lights dip for the drum roll and go cold for a miss, except on the board.
      if (dip > 0) {
        ctx.fillStyle = `rgba(4,3,8,${dip})`;
        ctx.fillRect(0, 0, w, board.y - 9);
        ctx.fillRect(0, board.y + board.h + 9, w, h);
        ctx.fillRect(0, board.y - 9, board.x - 9, board.h + 18);
        ctx.fillRect(board.x + board.w + 9, board.y - 9, w, board.h + 18);
      }
      if (flash > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = `rgba(255,244,220,${flash * 0.3})`;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      // The contestants at their podiums: you, and Wick from the habitat next door.
      const yours = shot.stage === "locked" ? "#ffc247" : verdict === "right" ? "#8dff6e" : verdict === "wrong" ? "#ff4a2e" : null;
      const pw = Math.min(tall ? w * .26 : w * .15, (h - board.y - board.h) / 2.41);
      const floor = h * 1.01;
      // You buzz in and lean toward the board; Wick, your rival, watches, then takes your
      // result the other way: a jump if you miss, a long face if you score.
      const you: ContestantState = shot.stage === "locked" ? "buzz" : verdict === "right" ? "win" : verdict === "wrong" ? "lose" : "idle";
      const wick: ContestantState = shot.stage === "locked" ? "watch" : verdict === "wrong" ? "win" : verdict === "right" ? "lose" : "idle";
      podium(ctx, tall ? w * 0.17 : w * 0.16, floor, pw, "you.png", "YOU", a, yours, you, since, t, 1);
      podium(ctx, tall ? w * 0.83 : w * 0.84, floor, pw, "wick.png", "WICK", b, null, wick, since, t + 1.3, -1);

      // Pimm, the host, between them at his lectern: facing you, reacting to everything.
      const mood: PimmMood = shot.stage === "locked" ? "lean" : verdict === "right" ? "cheer" : verdict === "wrong" ? "slump" : "idle";
      const pimmH = (h - board.y - board.h) * (tall ? .76 : .96);
      const pimmFloor = h * 1.01;
      const line = pimmLine(shot.stage, shot.round, shot.rounds, last ? last.isCorrect : null, last?.given === null, streakNow, shot.round * 7 + shot.answers.length);
      const saying = shot.stage === "asking" ? (shown > 0.4 && shown < 3.2 ? shown - 0.4 : -1) : since;
      const talking = saying >= 0 && saying < 1.1;
      drawPimm(ctx, w / 2, pimmFloor, pimmH, mood, shot.stage === "asking" ? shown : since, t, true, talking, [0, -0.7]);
      if (line && saying >= 0) bubble(ctx, w * (tall ? .635 : .657), board.y + board.h + h * .084, Math.min(w * (tall ? .305 : .194), h * .24), line, saying, w / 2 + pimmH * 0.16, pimmFloor - pimmH * 0.8);
      ctx.restore();
      return true;
    },
  };
}
