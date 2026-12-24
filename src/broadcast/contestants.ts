import { art, type ArtName } from "./art";
import { clamp, type Ctx, easeOut, light } from "./paint";

/**
 * The contestants: two characters from The Last Dev Team on Mars, given faces that move.
 * Their sprites are rendered models with their eyes and mouths baked in, so the rig
 * paints over them in the sprite's own skin tone (sampled from the picture): lids
 * that blink and droop, brows that lift and knit, a mouth that grins or drops open.
 * And they move like contestants: shifting their weight, slapping the buzzer,
 * leaning in for the drum roll, jumping for a win, sagging for a loss.
 */

export type ContestantState = "idle" | "buzz" | "watch" | "win" | "lose";
type Face = "neutral" | "happy" | "sad" | "nervous" | "shocked" | "blink";

interface Rig {
  /** The eyes' centres, as fractions of the sprite's width and height, and their radius as a fraction of its width. */
  eyes: [[number, number], [number, number]];
  eyeR: number;
  brow: { y: number; color: string; width: number };
  mouth: [number, number];
  mouthW: number;
  /** Where to sample the skin tone: round the eyes, and round the mouth (the lighting differs). */
  skinAt: [number, number];
  mouthSkinAt: [number, number];
  lip: string;
}

const RIGS: Partial<Record<ArtName, Rig>> = {
  "you.png": {
    eyes: [
      [0.37, 0.33],
      [0.667, 0.33],
    ],
    eyeR: 0.1,
    brow: { y: 0.232, color: "#1c110c", width: 0.11 },
    mouth: [0.528, 0.418],
    mouthW: 0.13,
    skinAt: [0.52, 0.31],
    mouthSkinAt: [0.46, 0.415],
    lip: "#4a1a16",
  },
  "wick.png": {
    eyes: [
      [0.417, 0.489],
      [0.597, 0.489],
    ],
    eyeR: 0.074,
    brow: { y: 0.415, color: "#2a1a72", width: 0.08 },
    mouth: [0.507, 0.556],
    mouthW: 0.09,
    skinAt: [0.507, 0.45],
    mouthSkinAt: [0.505, 0.6],
    lip: "#2a0c3a",
  },
};

const skins = new Map<string, string>();
/** The sprite's skin tone, read once from the picture itself. */
function skinOf(name: ArtName, image: HTMLImageElement, at: [number, number]): string {
  const key = `${name}@${at.join(",")}`;
  const hit = skins.get(key);
  if (hit) return hit;
  let tone = "#8a6050";
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 5;
    canvas.height = 5;
    const c = canvas.getContext("2d", { willReadFrequently: true });
    if (c) {
      const sx = at[0] * image.naturalWidth - 2;
      const sy = at[1] * image.naturalHeight - 2;
      c.drawImage(image, sx, sy, 5, 5, 0, 0, 5, 5);
      const data = c.getImageData(0, 0, 5, 5).data;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let i = 0; i < data.length; i += 4) {
        r += data[i] ?? 0;
        g += data[i + 1] ?? 0;
        b += data[i + 2] ?? 0;
      }
      const n = data.length / 4;
      tone = `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})`;
    }
  } catch {
    // A tainted canvas (it won't be: the art is same-origin). Fall back to a warm tone.
  }
  skins.set(key, tone);
  return tone;
}

function faceFor(state: ContestantState, since: number, t: number, phase: number): Face {
  if (state === "win") return "happy";
  if (state === "lose") return since < 0.5 ? "shocked" : "sad";
  if (state === "buzz" || state === "watch") return "nervous";
  // Idle: a blink every few seconds, each at its own rhythm.
  return (t + phase) % 3.9 < 0.13 ? "blink" : "neutral";
}

/** A lid over one eye, drawn down to `close` (0 open, 1 shut), with its edge tilted by `tilt`. */
function lid(ctx: Ctx, ex: number, ey: number, r: number, close: number, tilt: number, skin: string, line: string) {
  if (close <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.arc(ex, ey, r * 1.12, 0, Math.PI * 2);
  ctx.clip();
  const edge = ey - r * 1.12 + close * r * 2.24;
  ctx.beginPath();
  ctx.moveTo(ex - r * 1.3, ey - r * 1.3);
  ctx.lineTo(ex + r * 1.3, ey - r * 1.3);
  ctx.lineTo(ex + r * 1.3, edge + tilt * r);
  ctx.lineTo(ex - r * 1.3, edge - tilt * r);
  ctx.closePath();
  const shade = ctx.createLinearGradient(0, ey - r * 1.2, 0, edge);
  shade.addColorStop(0, skin);
  shade.addColorStop(1, skin);
  ctx.fillStyle = shade;
  ctx.fill();
  // The lid's lash line.
  ctx.strokeStyle = line;
  ctx.lineWidth = Math.max(1.2, r * 0.2);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(ex - r * 1.05, edge - tilt * r * 0.9);
  ctx.lineTo(ex + r * 1.05, edge + tilt * r * 0.9);
  ctx.stroke();
  ctx.restore();
}

function drawFace(ctx: Ctx, rig: Rig, skin: string, mouthSkin: string, iw: number, ih: number, face: Face, since: number, t: number) {
  if (face === "neutral") return;
  const r = rig.eyeR * iw;
  const eyes = rig.eyes.map(([fx, fy]) => [fx * iw, fy * ih] as const);
  const line = rig.brow.color;
  const [mx, my] = [rig.mouth[0] * iw, rig.mouth[1] * ih];
  const mw = rig.mouthW * iw;

  eyes.forEach(([ex, ey], i) => {
    const side = i === 0 ? -1 : 1;
    if (face === "blink") lid(ctx, ex, ey, r, 1, 0, skin, line);
    if (face === "happy") {
      // Eyes squeezed shut with joy: a smiling arc.
      lid(ctx, ex, ey, r, 1.02, 0, skin, skin);
      ctx.strokeStyle = line;
      ctx.lineWidth = Math.max(1.5, r * 0.26);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(ex, ey + r * 0.35, r * 0.7, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    if (face === "sad") lid(ctx, ex, ey, r, 0.45 * easeOut((since - 0.5) / 0.4), side * 0.35, skin, line);
    if (face === "nervous") lid(ctx, ex, ey, r, 0.2, side * 0.15, skin, line);
    // The brows.
    const lift = face === "shocked" ? -0.55 : face === "nervous" ? -0.2 : face === "happy" ? -0.25 : 0;
    // Sad and nervous lift the brows' inner ends.
    const raise = face === "sad" || face === "nervous" ? 0.5 : 0;
    if (face !== "blink") {
      const outer = rig.brow.y * ih + lift * r;
      const inner = outer - raise * r;
      const bw = rig.brow.width * iw;
      // Paint out the baked-in brow first.
      const at = rig.brow.y * ih;
      const out = ctx.createRadialGradient(ex, at, 0, ex, at, bw * 0.75);
      out.addColorStop(0, skin);
      out.addColorStop(0.75, skin);
      out.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = out;
      ctx.beginPath();
      ctx.ellipse(ex, at, bw * 0.75, r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = line;
      ctx.lineWidth = Math.max(1.6, r * 0.28);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(ex - bw / 2, side < 0 ? outer : inner);
      ctx.lineTo(ex + bw / 2, side < 0 ? inner : outer);
      ctx.stroke();
    }
  });

  if (face === "blink") return;
  // Paint out the baked-in mouth, then draw the new one.
  const patch = ctx.createRadialGradient(mx, my, 0, mx, my, mw * 0.85);
  patch.addColorStop(0, mouthSkin);
  patch.addColorStop(0.7, mouthSkin);
  patch.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = patch;
  ctx.beginPath();
  ctx.ellipse(mx, my, mw * 0.85, mw * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rig.lip;
  ctx.strokeStyle = rig.lip;
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(1.4, mw * 0.12);
  if (face === "happy") {
    // A big open grin, a tongue in it.
    ctx.beginPath();
    ctx.moveTo(mx - mw * 0.5, my - mw * 0.1);
    ctx.quadraticCurveTo(mx, my - mw * 0.02, mx + mw * 0.5, my - mw * 0.1);
    ctx.quadraticCurveTo(mx + mw * 0.4, my + mw * 0.55, mx, my + mw * 0.55);
    ctx.quadraticCurveTo(mx - mw * 0.4, my + mw * 0.55, mx - mw * 0.5, my - mw * 0.1);
    ctx.fill();
    ctx.fillStyle = "#e06a78";
    ctx.beginPath();
    ctx.ellipse(mx, my + mw * 0.38, mw * 0.22, mw * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (face === "sad") {
    ctx.beginPath();
    ctx.moveTo(mx - mw * 0.35, my + mw * 0.2);
    ctx.quadraticCurveTo(mx, my - mw * 0.18, mx + mw * 0.35, my + mw * 0.2);
    ctx.stroke();
  } else if (face === "shocked") {
    const open = easeOut(since / 0.2);
    ctx.beginPath();
    ctx.ellipse(mx, my + mw * 0.1, mw * 0.2, mw * 0.3 * open + 1, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (face === "nervous") {
    // A tight, wobbly little grimace.
    ctx.beginPath();
    const wob = Math.sin(t * 18) * mw * 0.03;
    ctx.moveTo(mx - mw * 0.35, my + wob);
    ctx.quadraticCurveTo(mx - mw * 0.17, my - mw * 0.12, mx, my);
    ctx.quadraticCurveTo(mx + mw * 0.17, my + mw * 0.12, mx + mw * 0.35, my - wob);
    ctx.stroke();
  }
}

/**
 * A contestant, standing with their feet at (x, feet), `height` tall, in `state`
 * since `since` seconds. `lean` is which way the board is (−1 left, 1 right).
 */
export function drawContestant(ctx: Ctx, sprite: ArtName, x: number, feet: number, height: number, state: ContestantState, since: number, t: number, lean: number) {
  const image = art(sprite);
  if (!image) return;
  const rig = RIGS[sprite];
  const iw = height * (image.naturalWidth / image.naturalHeight);
  const phase = x * 0.013;

  // Standing about: breathing, shifting weight from foot to foot.
  let dy = Math.sin(t * 1.7 + phase) * height * 0.006;
  let rotate = Math.sin(t * 0.8 + phase) * 0.022;
  let sx = 1;
  let sy = 1 + Math.sin(t * 2.3 + phase) * 0.008;
  if (state === "buzz") {
    // Slap the buzzer (a quick duck), then lean in toward the board, jittery.
    const slap = Math.max(0, Math.sin(clamp(since / 0.25) * Math.PI));
    dy += slap * height * 0.04;
    sy *= 1 - slap * 0.05;
    sx *= 1 + slap * 0.03;
    rotate = lean * 0.08 * easeOut((since - 0.2) / 0.5) + Math.sin(t * 31) * 0.008 * clamp((since - 0.4) / 0.3);
  }
  if (state === "watch") rotate = lean * 0.06 * easeOut(since / 0.6) + Math.sin(t * 2.1 + phase) * 0.01;
  if (state === "win") {
    // Two jumps for joy, a squash on each landing, a happy wiggle after.
    const jump = Math.max(0, Math.sin(Math.min(since, 1.6) * Math.PI * 2.5)) * (1 - clamp(since / 1.8));
    dy -= jump * height * 0.14;
    const land = jump < 0.04 && since < 1.8 ? 1 : 0;
    sy *= 1 - land * 0.07;
    sx *= 1 + land * 0.05;
    rotate = Math.sin(since * 9) * 0.07 * (0.4 + 0.6 * (1 - clamp(since / 2.4)));
  }
  if (state === "lose") {
    // A shake of the head, then the shoulders drop.
    rotate = Math.sin(since * 15) * 0.06 * (1 - clamp(since / 0.8)) - lean * 0.04 * easeOut((since - 0.6) / 0.6);
    const sag = easeOut((since - 0.5) / 0.6);
    sy *= 1 - 0.06 * sag;
    dy += height * 0.025 * sag;
  }

  ctx.save();
  ctx.translate(x, feet + dy);
  ctx.rotate(rotate);
  ctx.scale(sx, sy);
  ctx.drawImage(image, -iw / 2, -height, iw, height);
  if (rig) {
    ctx.translate(-iw / 2, -height);
    drawFace(ctx, rig, skinOf(sprite, image, rig.skinAt), skinOf(sprite, image, rig.mouthSkinAt), iw, height, faceFor(state, since, t, phase), since, t);
  }
  ctx.restore();

  if (state === "win" && since < 2) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + since * 2.5;
      const r = height * (0.25 + since * 0.2);
      light(ctx, x + Math.cos(a) * r, feet - height * 0.6 + Math.sin(a) * r * 0.6, 7, "#fff3a0", 0.8 * (1 - since / 2));
    }
  }
}
