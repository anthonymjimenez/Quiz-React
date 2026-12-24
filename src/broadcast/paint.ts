/**
 * Drawing tools for the studio camera. Everything on the air is painted into a
 * small canvas, about the real detail of a 1968 broadcast, and sent through the
 * receiver (tube.ts). Light is drawn as light: glows are added, not painted, so
 * bulbs and signs bloom the way incandescent lamps did on camera.
 */

export type Ctx = CanvasRenderingContext2D;

export const SHOW = "'Fraunces Variable', Georgia, serif";
export const SANS = "'Jost Variable', 'Futura', sans-serif";

export const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
export const easeInOut = (t: number) => {
  const x = clamp(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
/** A springy settle, for things that land. */
export const settle = (t: number) => {
  const x = clamp(t);
  return 1 - Math.pow(1 - x, 3) * Math.cos(x * Math.PI * 2.2);
};

/** A repeatable random from a number. */
export const rand = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const k = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}

/** Parses #rrggbb into [r, g, b]. */
export function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export const rgba = (hex: string, a: number) => {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
};

/** Mixes two hex colours. */
export function blend(a: string, b: string, t: number): string {
  const x = rgb(a);
  const y = rgb(b);
  const c = x.map((v, i) => Math.round(mix(v, y[i] ?? 0, t)));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

const glows = new Map<string, HTMLCanvasElement>();

/** A soft disc of light, made once per colour and reused: cheap to stamp hundreds of times. */
export function glow(color: string): HTMLCanvasElement {
  const cached = glows.get(color);
  if (cached) return cached;
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const [r, g, b] = rgb(color);
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, `rgba(${r},${g},${b},1)`);
    gradient.addColorStop(0.18, `rgba(${r},${g},${b},0.55)`);
    gradient.addColorStop(0.45, `rgba(${r},${g},${b},0.14)`);
    gradient.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }
  glows.set(color, canvas);
  return canvas;
}

/** Adds light: a glow of a given radius and strength. */
export function light(ctx: Ctx, x: number, y: number, radius: number, color: string, strength = 1) {
  if (strength <= 0.01) return;
  const previous = ctx.globalCompositeOperation;
  const alpha = ctx.globalAlpha;
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = clamp(strength);
  ctx.drawImage(glow(color), x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = previous;
}

/**
 * An incandescent bulb: a glass bead, a filament that glows from dull orange to
 * white-hot, and the light it throws. `level` runs from 0 (off) to 1.
 */
export function bulb(ctx: Ctx, x: number, y: number, r: number, level: number, tint = "#ffd68a") {
  // One pre-lit sprite per brightness step: a single draw, however many bulbs there are.
  const step = Math.round(clamp(level) * (BULB_STEPS - 1));
  const sprite = bulbSprite(step, tint);
  ctx.drawImage(sprite, x - r * 6, y - r * 6, r * 12, r * 12);
}

const BULB_STEPS = 9;
const bulbSprites = new Map<string, HTMLCanvasElement>();

/** A bulb at one brightness: its glass bead, the filament's glow, and the light it throws. */
function bulbSprite(step: number, tint: string): HTMLCanvasElement {
  const key = `${step}-${tint}`;
  const hit = bulbSprites.get(key);
  if (hit) return hit;
  const size = 48;
  const c = size / 2;
  const r = size / 12;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const level = step / (BULB_STEPS - 1);
    const [tr, tg, tb] = rgb(tint);
    if (level > 0.05) {
      const halo = ctx.createRadialGradient(c, c, 0, c, c, c);
      halo.addColorStop(0, `rgba(${tr},${tg},${tb},${0.75 * level})`);
      halo.addColorStop(0.2, `rgba(${tr},${tg},${tb},${0.32 * level})`);
      halo.addColorStop(0.55, `rgba(${tr},${tg},${tb},${0.08 * level})`);
      halo.addColorStop(1, `rgba(${tr},${tg},${tb},0)`);
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, size, size);
    }
    ctx.fillStyle = level > 0.05 ? blend("#5a3a14", "#fffaf0", level) : "#3a2a16";
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,250,235,${0.25 + level * 0.6})`;
    ctx.beginPath();
    ctx.arc(c - r * 0.3, c - r * 0.35, r * 0.38, 0, Math.PI * 2);
    ctx.fill();
  }
  bulbSprites.set(key, canvas);
  return canvas;
}

/** Bulbs around a rectangle, clockwise from the top-left. Returns how many. */
export function bulbFrame(ctx: Ctx, x: number, y: number, w: number, h: number, spacing: number, r: number, level: (i: number) => number, tint?: string) {
  const across = Math.max(2, Math.round(w / spacing));
  const down = Math.max(1, Math.round(h / spacing));
  let i = 0;
  for (let k = 0; k < across; k++) bulb(ctx, x + (w * (k + 0.5)) / across, y, r, level(i++), tint);
  for (let k = 0; k < down; k++) bulb(ctx, x + w, y + (h * (k + 0.5)) / down, r, level(i++), tint);
  for (let k = across - 1; k >= 0; k--) bulb(ctx, x + (w * (k + 0.5)) / across, y + h, r, level(i++), tint);
  for (let k = down - 1; k >= 0; k--) bulb(ctx, x, y + (h * (k + 0.5)) / down, r, level(i++), tint);
  return i;
}

/** The largest size (down to a floor) at which `text` fits `width` on one line. */
export function fit(ctx: Ctx, text: string, font: (size: number) => string, width: number, max: number, min: number): number {
  const key = `${text}|${font(1)}|${Math.round(width)}|${max}|${min}`;
  const hit = fits.get(key);
  if (hit !== undefined) {
    ctx.font = font(hit);
    return hit;
  }
  let size = max;
  while (size > min) {
    ctx.font = font(size);
    if (ctx.measureText(text).width <= width) break;
    size -= 1;
  }
  ctx.font = font(size);
  fits.set(key, size);
  if (fits.size > 400) fits.delete(fits.keys().next().value as string);
  return size;
}
const fits = new Map<string, number>();

/** Breaks text into lines no wider than `width`, at the current font. */
export function wrap(ctx: Ctx, text: string, width: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const attempt = line ? `${line} ${word}` : word;
    if (ctx.measureText(attempt).width > width && line) {
      lines.push(line);
      line = word;
    } else line = attempt;
  }
  if (line) lines.push(line);
  return lines;
}

/** The biggest size at which text wraps into at most `maxLines` lines within `width`. Remembered, since it's found by trial. */
export function fitLines(ctx: Ctx, text: string, font: (size: number) => string, width: number, maxLines: number, max: number, min: number) {
  const key = `${text}|${font(1)}|${Math.round(width)}|${maxLines}|${max}|${min}`;
  const hit = fitted.get(key);
  if (hit) {
    ctx.font = font(hit.size);
    return hit;
  }
  const found = fitLinesUncached(ctx, text, font, width, maxLines, max, min);
  fitted.set(key, found);
  if (fitted.size > 400) fitted.delete(fitted.keys().next().value as string);
  return found;
}
const fitted = new Map<string, { size: number; lines: string[] }>();

function fitLinesUncached(ctx: Ctx, text: string, font: (size: number) => string, width: number, maxLines: number, max: number, min: number) {
  for (let size = max; size >= min; size -= 1) {
    ctx.font = font(size);
    const lines = wrap(ctx, text, width);
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= width)) return { size, lines };
  }
  ctx.font = font(min);
  return { size: min, lines: wrap(ctx, text, width) };
}

/** A cached offscreen canvas, rebuilt only when its key changes. */
export function cached(key: string, width: number, height: number, paint: (ctx: Ctx) => void): HTMLCanvasElement {
  const hit = layers.get(key);
  if (hit && hit.width === width && hit.height === height) return hit;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) paint(ctx);
  layers.set(key, canvas);
  if (layers.size > 24) layers.delete(layers.keys().next().value as string);
  return canvas;
}
const layers = new Map<string, HTMLCanvasElement>();

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A scene on the air. `draw` paints one frame and says whether it's still moving. */
export interface Scene {
  id: string;
  draw(ctx: Ctx, w: number, h: number, now: number): boolean;
}
