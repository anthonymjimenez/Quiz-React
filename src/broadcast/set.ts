import { blend, bulb, cached, clamp, type Ctx, light, mix, rand, rgba, type Rect, rr } from "./paint";

/**
 * The studio: a set built inside a habitat on Mars, in the look of The Last Dev Team
 * on Mars. Rose metal panels, riveted at the seams; tall windows onto the night;
 * round ceiling lamps; a glossy tiled floor. The board is built into the wall, the
 * centre of everything. The show's lights live in it: colour washes up the panels,
 * a neon strip under the ceiling, the lamps overhead, and glitter for the big wins.
 */

export interface Palette {
  a: string;
  b: string;
  deep: string;
}

export type LightingCue = "idle" | "open" | "drumroll" | "win" | "lose";

export interface SetLights {
  cue: LightingCue;
  since: number;
  t: number;
}

const PANELS = 8;

/** The set's two tall windows. */
function WINDOWS(w: number, h: number): Rect[] {
  return [w * 0.018, w * 0.9].map((x) => ({ x, y: h * 0.13, w: w * 0.082, h: h * 0.5 }));
}

/**
 * The view from the windows: the Martian night, not the dusk outside the room.
 * A deep blue-violet sky, dust glowing rose along the horizon, stars, ridges going
 * back in layers, and on the right, the next habitat's greenhouse dome, lit green.
 */
function outside(ctx: Ctx, r: Rect, side: number) {
  const sky = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  sky.addColorStop(0, "#0c0a22");
  sky.addColorStop(0.55, "#2a1a44");
  sky.addColorStop(0.78, "#7a4a5e");
  sky.addColorStop(0.86, "#c07a62");
  sky.addColorStop(1, "#3a1a14");
  ctx.fillStyle = sky;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  for (let i = 0; i < 26; i++) {
    const sx = r.x + rand(i * 3 + side * 101) * r.w;
    const sy = r.y + rand(i * 3 + 1 + side * 101) * r.h * 0.7;
    ctx.fillStyle = `rgba(255,250,240,${0.35 + rand(i * 3 + 2 + side * 101) * 0.6})`;
    ctx.fillRect(sx, sy, 1, 1);
  }
  // The ridges: far ones pale with dust, near ones dark.
  const layers: [number, string][] = [
    [0.8, "#7a4048"],
    [0.86, "#4a2228"],
    [0.93, "#24100e"],
  ];
  layers.forEach(([at, color], k) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(r.x, r.y + r.h);
    for (let i = 0; i <= 8; i++) {
      const x = r.x + (i / 8) * r.w;
      const y = r.y + r.h * (at - rand(i + k * 17 + side * 7) * 0.05);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(r.x + r.w, r.y + r.h);
    ctx.closePath();
    ctx.fill();
  });
  if (side === 1) {
    // The next habitat's greenhouse, glowing on the ridge, and its comms tower.
    const dx = r.x + r.w * 0.38;
    const dy = r.y + r.h * 0.855;
    const dome = ctx.createRadialGradient(dx, dy, 0, dx, dy, r.w * 0.26);
    dome.addColorStop(0, "#d8ffb0");
    dome.addColorStop(0.6, "#6ad27a");
    dome.addColorStop(1, "#2a6a3a");
    ctx.fillStyle = dome;
    ctx.beginPath();
    ctx.ellipse(dx, dy, r.w * 0.24, r.w * 0.16, 0, Math.PI, 0);
    ctx.fill();
    light(ctx, dx, dy - r.w * 0.06, r.w * 0.5, "#8aff9a", 0.35);
    ctx.fillStyle = "#1a0c0a";
    ctx.fillRect(r.x + r.w * 0.74, r.y + r.h * 0.62, 1.5, r.h * 0.25);
  }
}

/** The fixed parts: wall, windows, ceiling and floor. Painted once per colour scheme and size. */
function build(ctx: Ctx, w: number, h: number, p: Palette) {
  const ceiling = h * 0.08;
  const floorY = h * 0.7;
  const wallTop = blend("#b98a7e", p.deep, 0.45);
  const wallBottom = blend("#8a5e56", p.deep, 0.55);

  // The wall: panels, each gently rounded by the light, riveted at the seams.
  const pw = w / PANELS;
  for (let i = 0; i < PANELS; i++) {
    const g = ctx.createLinearGradient(i * pw, 0, (i + 1) * pw, 0);
    g.addColorStop(0, blend(wallTop, "#000000", 0.18));
    g.addColorStop(0.45, wallTop);
    g.addColorStop(1, blend(wallTop, "#000000", 0.25));
    ctx.fillStyle = g;
    ctx.fillRect(i * pw, ceiling, pw + 1, floorY - ceiling);
  }
  const fall = ctx.createLinearGradient(0, ceiling, 0, floorY);
  fall.addColorStop(0, "rgba(0,0,0,0.15)");
  fall.addColorStop(0.5, "rgba(0,0,0,0)");
  fall.addColorStop(1, rgba(wallBottom, 0.6));
  ctx.fillStyle = fall;
  ctx.fillRect(0, ceiling, w, floorY - ceiling);
  ctx.fillStyle = "rgba(30,12,10,0.45)";
  for (let i = 1; i < PANELS; i++) ctx.fillRect(i * pw - 1, ceiling, 2, floorY - ceiling);
  const band = ceiling + (floorY - ceiling) * 0.38;
  ctx.fillRect(0, band, w, 2);
  ctx.fillStyle = "rgba(255,230,215,0.35)";
  for (let i = 0; i <= PANELS; i++) {
    for (const y of [ceiling + 8, band - 6, band + 8, floorY - 8]) {
      ctx.beginPath();
      ctx.arc(i * pw + (i === 0 ? 5 : i === PANELS ? -5 : 0), y, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Tall windows at either end, out onto the Martian night.
  WINDOWS(w, h).forEach((win, side) => {
    const { x: wx, y: wy, w: ww, h: wh } = win;
    rr(ctx, wx - 4, wy - 4, ww + 8, wh + 8, ww * 0.5);
    ctx.fillStyle = "#d9d2c6";
    ctx.fill();
    ctx.save();
    rr(ctx, wx, wy, ww, wh, ww * 0.46);
    ctx.clip();
    outside(ctx, win, side);
    ctx.restore();
  });

  // The ceiling: dark, with the lamp housings.
  const top = ctx.createLinearGradient(0, 0, 0, ceiling);
  top.addColorStop(0, "#120a0a");
  top.addColorStop(1, "#2a1816");
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, w, ceiling);
  ctx.fillStyle = "#4a3430";
  ctx.fillRect(0, ceiling - 2, w, 2);

  // The floor: glossy tiles, running away toward the board.
  const floor = ctx.createLinearGradient(0, floorY, 0, h);
  floor.addColorStop(0, blend("#7a4030", p.deep, 0.35));
  floor.addColorStop(1, blend("#3a1a10", p.deep, 0.4));
  ctx.fillStyle = floor;
  ctx.fillRect(0, floorY, w, h - floorY);
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = 1;
  const vx = w / 2;
  const vy = h * 0.3;
  for (let i = -10; i <= 10; i++) {
    const bx = w / 2 + i * w * 0.12;
    ctx.beginPath();
    ctx.moveTo(vx + (bx - vx) * ((floorY - vy) / (h - vy)), floorY);
    ctx.lineTo(bx, h);
    ctx.stroke();
  }
  for (let k = 1; k < 6; k++) {
    const y = floorY + (h - floorY) * Math.pow(k / 6, 1.6);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,240,225,0.25)";
  ctx.fillRect(0, floorY, w, 1);
}

/** How bright the washes are, for each cue, per wash i. */
function wash(cue: LightingCue, since: number, t: number, i: number): number {
  if (cue === "drumroll") return (i + Math.floor(t * 12)) % 4 === 0 ? 0.9 : 0.15;
  if (cue === "win") return since < 1.4 ? (Math.floor(since * 8 + i) % 2 ? 1 : 0.3) : 0.8 + 0.2 * Math.sin(t * 3 + i);
  if (cue === "lose") return mix(0.7, 0.12, clamp(since / 0.8));
  if (cue === "open") return 0.6 + 0.4 * Math.sin(t * 2.4 - i * 0.8);
  return 0.55 + 0.25 * Math.sin(t * 0.9 - i * 0.7);
}

/** Draws the set, lit for the cue. */
export function drawSet(ctx: Ctx, w: number, h: number, p: Palette, lights: SetLights) {
  const { cue, since, t } = lights;
  ctx.drawImage(cached(`set-${p.a}-${p.b}-${p.deep}-${w}x${h}`, w, h, (c) => build(c, w, h, p)), 0, 0);

  // Outside, the night moves on: Phobos climbing across the left window (it rises in
  // the west, twice a day), and the comms tower's beacon blinking in the right.
  const [left, right] = WINDOWS(w, h);
  if (left && right) {
    const orbit = (t / 46) % 1;
    ctx.save();
    rr(ctx, left.x, left.y, left.w, left.h, left.w * 0.46);
    ctx.clip();
    const px = left.x + left.w * (0.85 - orbit * 0.7);
    const py = left.y + left.h * (0.72 - orbit * 0.6);
    const pr = left.w * 0.1;
    // A lumpy little moon, lit from the lower left.
    const moon = ctx.createRadialGradient(px - pr * 0.5, py + pr * 0.3, 0, px, py, pr * 1.4);
    moon.addColorStop(0, "#d8ccbe");
    moon.addColorStop(0.6, "#8a7c74");
    moon.addColorStop(1, "#3a3040");
    ctx.fillStyle = moon;
    ctx.beginPath();
    ctx.ellipse(px, py, pr * 1.25, pr, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (t % 2.2 < 0.35) light(ctx, right.x + right.w * 0.745, right.y + right.h * 0.62, right.w * 0.18, "#ff4a3a", 0.9);
  }

  // Colour washes up the wall from floor-level lights, in the round's two colours.
  const washes = 6;
  for (let i = 0; i < washes; i++) {
    const x = ((i + 0.5) / washes) * w;
    const color = cue === "lose" ? "#5a78c8" : i % 2 ? p.a : p.b;
    const level = wash(cue, since, t, i);
    light(ctx, x, h * 0.68, w * 0.16, color, 0.45 * level);
    light(ctx, x, h * 0.45, w * 0.09, color, 0.18 * level);
  }

  // The neon strip under the ceiling.
  const neon = cue === "lose" ? 0.25 : cue === "drumroll" ? 0.6 + 0.4 * Math.sin(t * 30) : 1;
  ctx.fillStyle = blend(blend(p.a, "#000000", 0.5), blend(p.a, "#fff6ee", 0.55), neon);
  ctx.fillRect(0, h * 0.082, w, 2.5);
  for (let i = 0; i < 8; i++) light(ctx, ((i + 0.5) / 8) * w, h * 0.085, w * 0.08, p.a, 0.18 * neon);

  // Round lamps in the ceiling.
  for (let i = 0; i < 5; i++) {
    const x = ((i + 0.5) / 5) * w;
    const on = cue === "lose" ? 0.25 : cue === "win" && since < 1.4 ? (Math.floor(since * 8 + i) % 2 ? 1 : 0.4) : 0.85;
    bulb(ctx, x, h * 0.04, 4.5, on, "#fff0d8");
  }

  // Glitter for the big moments.
  if (cue === "win" || cue === "open") {
    const amount = cue === "win" ? 46 : 14;
    for (let g = 0; g < amount; g++) {
      const speed = 0.12 + rand(g) * 0.16;
      const fall = ((cue === "win" ? since : t) * speed + rand(g + 50)) % 1;
      const gx = rand(g + 9) * w + Math.sin(t * 2 + g) * 6;
      const twinkle = 0.5 + 0.5 * Math.sin(t * 14 + g * 2.3);
      light(ctx, gx, fall * h * 0.85, 3.2, g % 3 ? "#fff3c8" : blend(p.a, "#ffffff", 0.5), twinkle * (cue === "win" ? 0.9 : 0.5));
    }
  }
}

/** The board's reflection in the glossy floor, and the light it throws across it. */
export function floorGlow(ctx: Ctx, h: number, board: Rect, color: string, level: number) {
  light(ctx, board.x + board.w / 2, h * 0.76, board.w * 0.5, color, 0.28 * level);
}
