import { art } from "./art";
import { cached, clamp, type Ctx, easeOut, fitLines, light, rand, rr, SANS, settle, SHOW } from "./paint";

/**
 * Pimm, the show's host: the little green alien from The Last Dev Team on Mars. He
 * faces you from his lectern and reacts to everything you do. The game's own
 * renders of him, given life by how they're moved: a breath, a lean, a leap, a
 * slump, a wave.
 */
export type PimmMood = "idle" | "lean" | "cheer" | "slump" | "wave";

export type Face = "neutral" | "happy" | "delighted" | "excited" | "nervous" | "shocked" | "sad" | "wink" | "talk";

/** His face, from his mood, how long he's been in it, and whether he's talking. */
function faceFor(mood: PimmMood, since: number, t: number, talking: boolean): Face {
  if (mood === "lean") return "nervous";
  if (mood === "cheer") return since < 0.45 ? "excited" : since < 1.8 ? "delighted" : "happy";
  if (mood === "slump") return since < 0.6 ? "shocked" : "sad";
  if (talking) return "talk";
  if (mood === "wave") return t % 5.2 > 4.6 ? "wink" : "happy";
  return t % 7 > 5.2 ? "happy" : "neutral";
}

const SKIN_LIGHT = "#66dc5c";
const SKIN_EDGE = "#4cbf45";
const BROW = "#1d5e1b";
const MOUTH = "#3a1014";

/** A soft patch of his own green over the sprite's face, feathered so it melts into the render. */
function facePatch(w: number, h: number): HTMLCanvasElement {
  return cached(`pim-face-${Math.round(w)}x${Math.round(h)}`, Math.ceil(w * 0.46), Math.ceil(h * 0.26), (c) => {
    const cw = c.canvas.width;
    const ch = c.canvas.height;
    const body = c.createRadialGradient(cw * 0.5, ch * 0.35, 0, cw * 0.5, ch * 0.45, cw * 0.55);
    body.addColorStop(0, SKIN_LIGHT);
    body.addColorStop(1, SKIN_EDGE);
    c.fillStyle = body;
    c.fillRect(0, 0, cw, ch);
    // Feather the edges away.
    c.globalCompositeOperation = "destination-in";
    c.setTransform(1, 0, 0, ch / cw, 0, 0);
    const fade = c.createRadialGradient(cw / 2, cw / 2, 0, cw / 2, cw / 2, cw / 2);
    fade.addColorStop(0, "rgba(0,0,0,1)");
    fade.addColorStop(0.72, "rgba(0,0,0,1)");
    fade.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = fade;
    c.fillRect(0, 0, cw, cw);
  });
}

/**
 * Pimm's face, drawn in the sprite's own frame (origin at its top-left, w by h): the
 * glossy eyes, brows, mouth and blush of his portrait, in any expression.
 */
function drawFace(ctx: Ctx, w: number, h: number, face: Face, t: number, lookX: number, lookY: number) {
  const X = (n: number) => n * w;
  const Y = (n: number) => n * h;
  ctx.drawImage(facePatch(w, h), X(0.507) - w * 0.23, Y(0.487) - h * 0.13);

  const blink = t % 3.7 < 0.12 && face !== "delighted" && face !== "shocked";
  const wide = face === "excited" || face === "shocked" ? 1.14 : 1;
  const eyes: [number, number][] = [
    [0.41, 0.483],
    [0.604, 0.483],
  ];
  eyes.forEach(([ex, ey], i) => {
    const cx = X(ex);
    const cy = Y(ey);
    const rx = w * 0.066 * wide;
    const ry = h * 0.051 * wide;
    const arc = face === "delighted" || (face === "wink" && i === 0);
    if (arc || blink) {
      // A happy squint, or a blink: just the line of the lid.
      ctx.strokeStyle = BROW;
      ctx.lineWidth = w * 0.016;
      ctx.lineCap = "round";
      ctx.beginPath();
      if (arc) ctx.arc(cx, cy + ry * 0.3, rx * 0.8, Math.PI * 1.15, Math.PI * 1.85);
      else {
        ctx.moveTo(cx - rx * 0.85, cy);
        ctx.quadraticCurveTo(cx, cy + ry * 0.35, cx + rx * 0.85, cy);
      }
      ctx.stroke();
      return;
    }
    // The eyeball: white, shaded at the bottom, with a soft edge.
    const ball = ctx.createRadialGradient(cx - rx * 0.2, cy - ry * 0.3, 0, cx, cy, rx * 1.1);
    ball.addColorStop(0, "#ffffff");
    ball.addColorStop(0.75, "#eef1ee");
    ball.addColorStop(1, "#c9d2c9");
    ctx.fillStyle = ball;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(20,70,20,0.45)";
    ctx.lineWidth = w * 0.006;
    ctx.stroke();
    // The pupil, looking where he's looking.
    const pr = w * (face === "shocked" ? 0.022 : face === "excited" ? 0.044 : 0.038);
    const px = cx + lookX * rx * 0.4;
    const py = cy + lookY * ry * 0.35 + ry * 0.08;
    ctx.fillStyle = "#0c0c10";
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(px + pr * 0.35, py - pr * 0.4, pr * 0.32, 0, Math.PI * 2);
    ctx.fill();
    if (face === "excited") {
      ctx.beginPath();
      ctx.arc(px - pr * 0.35, py + pr * 0.35, pr * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
    // Heavy lids for sadness.
    if (face === "sad") {
      ctx.fillStyle = SKIN_EDGE;
      ctx.beginPath();
      const tilt = i === 0 ? 0.25 : -0.25;
      ctx.ellipse(cx, cy - ry * 0.62, rx * 1.1, ry * 0.62, tilt, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Brows: where they sit says most of it.
  const lift = face === "excited" || face === "shocked" ? -0.03 : face === "happy" || face === "delighted" || face === "wink" || face === "talk" ? -0.014 : 0;
  const worried = face === "nervous" || face === "sad" ? 1 : 0;
  ctx.strokeStyle = BROW;
  ctx.lineWidth = w * 0.02;
  ctx.lineCap = "round";
  eyes.forEach(([ex], i) => {
    const side = i === 0 ? -1 : 1;
    const cx = X(ex);
    const cy = Y(0.41 + lift);
    const inner = cy - worried * h * 0.02;
    const outer = cy + worried * h * 0.008;
    ctx.beginPath();
    ctx.moveTo(cx + side * w * 0.05, outer);
    ctx.quadraticCurveTo(cx, cy - h * 0.012, cx - side * w * 0.045, inner);
    ctx.stroke();
  });

  // Blush, when he's pleased.
  if (face === "happy" || face === "delighted" || face === "excited" || face === "wink") {
    ctx.fillStyle = "rgba(255,150,165,0.55)";
    for (const bx of [0.36, 0.655]) {
      ctx.beginPath();
      ctx.ellipse(X(bx), Y(0.545), w * 0.04, h * 0.016, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The mouth.
  const mx = X(0.507);
  const my = Y(0.565);
  ctx.lineCap = "round";
  const open = (width: number, height: number, tongue: boolean) => {
    ctx.fillStyle = MOUTH;
    ctx.beginPath();
    ctx.moveTo(mx - width, my - height * 0.25);
    ctx.quadraticCurveTo(mx, my - height * 0.45, mx + width, my - height * 0.25);
    ctx.quadraticCurveTo(mx + width * 0.8, my + height, mx, my + height);
    ctx.quadraticCurveTo(mx - width * 0.8, my + height, mx - width, my - height * 0.25);
    ctx.fill();
    if (tongue) {
      ctx.fillStyle = "#ff7a8a";
      ctx.beginPath();
      ctx.ellipse(mx, my + height * 0.7, width * 0.5, height * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  const smile = (width: number, depth: number) => {
    ctx.strokeStyle = MOUTH;
    ctx.lineWidth = w * 0.014;
    ctx.beginPath();
    ctx.moveTo(mx - width, my - depth * 0.2);
    ctx.quadraticCurveTo(mx, my + depth, mx + width, my - depth * 0.2);
    ctx.stroke();
  };
  if (face === "neutral") smile(w * 0.035, h * 0.01);
  else if (face === "happy" || face === "wink") smile(w * 0.06, h * 0.028);
  else if (face === "delighted") open(w * 0.07, h * 0.045, true);
  else if (face === "excited") open(w * 0.055, h * 0.055, true);
  else if (face === "talk") {
    if (Math.floor(t * 7) % 2) open(w * 0.045, h * 0.035, true);
    else smile(w * 0.05, h * 0.02);
  } else if (face === "shocked") {
    ctx.fillStyle = MOUTH;
    ctx.beginPath();
    ctx.ellipse(mx, my + h * 0.01, w * 0.026, h * 0.026, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (face === "sad") {
    ctx.strokeStyle = MOUTH;
    ctx.lineWidth = w * 0.014;
    ctx.beginPath();
    ctx.moveTo(mx - w * 0.045, my + h * 0.018);
    ctx.quadraticCurveTo(mx, my - h * 0.014, mx + w * 0.045, my + h * 0.018);
    ctx.stroke();
  } else if (face === "nervous") {
    // A wobbly, uncertain line.
    ctx.strokeStyle = MOUTH;
    ctx.lineWidth = w * 0.012;
    ctx.beginPath();
    for (let k = 0; k <= 8; k++) {
      const px = mx - w * 0.05 + (k / 8) * w * 0.1;
      const py = my + Math.sin(k * 1.6 + t * 6) * h * 0.005;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
}

/**
 * Pimm standing with his feet at (x, floor), `height` tall, in a mood that began
 * `since` seconds ago. `t` is the scene clock. `lectern` puts his stand in front of him.
 */
export function drawPimm(ctx: Ctx, x: number, floor: number, height: number, mood: PimmMood, since: number, t: number, lectern = true, talking = false, look: [number, number] = [0, 0], face?: Face) {
  const idle = art("pim-idle.png");
  const step = art("pim-walk.png");
  if (!idle) return;
  // The pose: the alternate frame now and then when idle, always when he's excited.
  const lively = mood === "cheer" || mood === "wave" || (mood === "idle" && t % 4.6 > 4.0);
  const image = lively && step ? step : idle;
  const w = height * (image.naturalWidth / image.naturalHeight);

  let dx = 0;
  let dy = 0;
  let rotate = 0;
  let sx = 1;
  let sy = 1 + Math.sin(t * 2.4) * 0.012; // He breathes.
  if (mood === "idle") dy = Math.sin(t * 1.6) * height * 0.008;
  if (mood === "lean") {
    // Leaning toward the board, nervous.
    rotate = -0.09 * easeOut(since / 0.4);
    dx = Math.sin(t * 40) * height * 0.004 * clamp(since / 0.3);
  }
  if (mood === "cheer") {
    // A leap for joy, a squash on landing, then a happy bounce.
    const hop = Math.max(0, Math.sin(Math.min(since, 1.6) * Math.PI * 2.2)) * (1 - clamp(since / 1.8));
    dy = -hop * height * 0.16;
    const land = hop < 0.05 && since < 1.8 ? 1 : 0;
    sy *= 1 - land * 0.06;
    sx *= 1 + land * 0.05;
    rotate = Math.sin(since * 10) * 0.05 * (1 - clamp(since / 1.6));
  }
  if (mood === "slump") {
    // He shakes his head, then sags.
    rotate = Math.sin(since * 16) * 0.07 * (1 - clamp(since / 0.7)) + 0.06 * easeOut((since - 0.5) / 0.5);
    sy *= 1 - 0.07 * easeOut((since - 0.4) / 0.5);
    dy = height * 0.02 * easeOut((since - 0.4) / 0.5);
  }
  if (mood === "wave") rotate = Math.sin(t * 5) * 0.04;

  // His shadow on the stage.
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(x, floor, w * 0.38, height * 0.035, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x + dx, floor + dy);
  ctx.rotate(rotate);
  ctx.scale(sx, sy);
  ctx.drawImage(image, -w / 2, -height, w, height);
  // His face, alive: the sprite's own, repainted for the moment.
  ctx.translate(-w / 2, -height);
  const eyes: [number, number] = mood === "lean" ? [-0.6, -0.8] : look;
  drawFace(ctx, w, height, face ?? faceFor(mood, since, t, talking), t, eyes[0] + Math.sin(t * 0.7) * 0.15, eyes[1]);
  ctx.restore();

  // The stage lights catch him.
  light(ctx, x - w * 0.2, floor - height * 0.75 + dy, height * 0.35, "#fff0d0", 0.12);

  if (mood === "cheer" && since < 2.2) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + since * 2;
      const r = height * (0.35 + since * 0.25);
      light(ctx, x + Math.cos(a) * r, floor - height * 0.6 + dy + Math.sin(a) * r * 0.6, 8, i % 2 ? "#fff3a0" : "#b8ff9a", 0.9 * (1 - since / 2.2));
    }
  }
  if (mood === "slump" && since > 0.5) {
    // A bead of sweat.
    const drop = easeOut((since - 0.5) / 0.6);
    const sxp = x + w * 0.3;
    const syp = floor - height * 0.86 + drop * height * 0.12 + dy;
    ctx.fillStyle = "rgba(150,210,255,0.9)";
    ctx.beginPath();
    ctx.moveTo(sxp, syp - height * 0.04);
    ctx.quadraticCurveTo(sxp + height * 0.025, syp, sxp, syp + height * 0.015);
    ctx.quadraticCurveTo(sxp - height * 0.025, syp, sxp, syp - height * 0.04);
    ctx.fill();
  }

  if (lectern) {
    // His lectern: chrome-trimmed, with his name in lights.
    const lw = w * 0.9;
    const lh = height * 0.26;
    const lx = x - lw / 2;
    const ly = floor - lh;
    const body = ctx.createLinearGradient(lx, 0, lx + lw, 0);
    body.addColorStop(0, "#1c1412");
    body.addColorStop(0.45, "#3e2a22");
    body.addColorStop(1, "#120c0a");
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx + lw, ly);
    ctx.lineTo(lx + lw * 0.9, floor);
    ctx.lineTo(lx + lw * 0.1, floor);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#e9e3d6";
    ctx.fillRect(lx - 2, ly - 3, lw + 4, 3);
    ctx.fillStyle = "#5fcf52";
    ctx.font = `italic 900 ${Math.round(lh * 0.32)}px ${SHOW}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Pimm", x, ly + lh * 0.45);
    light(ctx, x, ly + lh * 0.45, lw * 0.6, "#5fcf52", 0.35 + 0.1 * Math.sin(t * 3));
  }
}

/**
 * A speech bubble, with its tail pointing at (tx, ty). It pops in with a bounce
 * `since` seconds after it's said.
 */
export function bubble(ctx: Ctx, x: number, y: number, maxW: number, text: string, since: number, tx: number, ty: number) {
  const pop = settle(since / 0.35);
  if (pop <= 0.01) return;
  // The bubble and its words are lettered once, then just placed: type is expensive to set.
  const { size, lines } = fitLines(ctx, text, (s) => `italic 800 ${s}px ${SHOW}`, maxW * 0.84, 2, Math.round(maxW * 0.16), 9);
  ctx.font = `italic 800 ${size}px ${SHOW}`;
  const textW = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const bw = Math.ceil(textW + size * 1.3);
  const bh = Math.ceil(lines.length * size * 1.15 + size * 0.8);
  const card = cached(`bubble-${text}-${size}`, bw + 6, bh + 6, (c) => {
    c.fillStyle = "rgba(0,0,0,0.3)";
    rr(c, 3, 4, bw, bh, bh * 0.4);
    c.fill();
    c.fillStyle = "#fffaf0";
    rr(c, 0, 0, bw, bh, bh * 0.4);
    c.fill();
    c.fillStyle = "#1d140b";
    c.font = `italic 800 ${size}px ${SHOW}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    lines.forEach((line, i) => c.fillText(line, bw / 2, bh / 2 + (i - (lines.length - 1) / 2) * size * 1.15));
  });
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pop, pop);
  ctx.fillStyle = "#fffaf0";
  ctx.beginPath();
  const ax = clamp((tx - x) / pop, -bw * 0.3, bw * 0.3);
  ctx.moveTo(ax - size * 0.3, bh / 2 - 2);
  ctx.lineTo((tx - x) / pop, (ty - y) / pop);
  ctx.lineTo(ax + size * 0.3, bh / 2 - 2);
  ctx.fill();
  ctx.drawImage(card, -bw / 2, -bh / 2);
  ctx.restore();
}

/** What Pimm says at each moment of a round. */
export function pimmLine(stage: "asking" | "locked" | "verdict", round: number, rounds: number, right: boolean | null, timedOut: boolean, streak: number, seed: number): string | null {
  if (stage === "asking") return round === rounds ? "For the grand prize!" : (["An easy one to start!", "Getting warmer…", "Ooh, a tricky one!"][round - 1] ?? "Here we go!");
  if (stage === "locked") return "Locked in…";
  if (right) return streak >= 3 ? "On fire!" : (["Correct!", "Brilliant!", "Out of this world!"][Math.floor(rand(seed) * 3)] ?? "Correct!");
  if (timedOut) return "Too slow, Earthling!";
  return ["Oh no!", "So close!", "Ouch!"][Math.floor(rand(seed) * 3)] ?? "Oh no!";
}

void SANS;
