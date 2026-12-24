import { gold, headline, ink, label, paper, rays, stripe } from "./graphics";
import { sponsors } from "../game/episode";
import { art, type ArtName, cover } from "./art";
import { bubble, drawPimm } from "./host";
import { blend, cached, clamp, type Ctx, easeInOut, easeOut, fit, SHOW, light, rand, rr, SANS, type Scene, settle } from "./paint";

// Three fast product shots and a printed offer. The same film runs on the dial.
export const AD_BEATS = [2400, 2250, 3000, 3400];
export const AD_MS = AD_BEATS.reduce((total, ms) => total + ms, 0);
export const AD_AT = AD_BEATS.map((_, i) => AD_BEATS.slice(0, i).reduce((total, ms) => total + ms, 0));

type Id = "rover" | "toast" | "perk";

const LOOK = {
  rover: { base: "#ad321e", ray: "#db542d", promise: "Six wheels. No roads.", terms: "Fuel sold separately. So is the road." },
  toast: { base: "#075254", ray: "#118485", promise: "Breakfast at escape velocity.", terms: "Bread requires clearance from Marcus." },
  perk: { base: "#64294d", ray: "#a43c62", promise: "The night shift in a cup.", terms: "Sleep sold separately." },
};
const CAPTIONS: Record<Id, [string, string, string]> = {
  rover: ["Missed the last shuttle?", "Meet your new commute.", "Zero traffic. One whole planet."],
  toast: ["Smoke alarm for breakfast?", "Meet the Toast-O-Matic.", "Catch it while it’s hot."],
  perk: ["Another 06:00 emergency?", "Percolux. On call all night.", "Even Okafor drinks it."],
};

// ---------- The models: chrome, turned on a lathe and lit like a 1968 pack shot ----------

const strips = new Map<string, HTMLCanvasElement>();
function strip(key: string, stops: [number, string][]): HTMLCanvasElement {
  const hit = strips.get(key);
  if (hit) return hit;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 1;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 256, 0);
    stops.forEach(([at, color]) => g.addColorStop(at, color));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 1);
  }
  strips.set(key, canvas);
  return canvas;
}

/** Chrome, reflecting the habitat: warm rose and Mars-orange in the bands, not studio grey. */
const CHROME: [number, string][] = [
  [0, "#201416"],
  [0.1, "#f4e8e2"],
  [0.17, "#5a4448"],
  [0.3, "#e0c8bc"],
  [0.4, "#fffaf4"],
  [0.47, "#8a6a64"],
  [0.62, "#f0d2b8"],
  [0.74, "#4a3034"],
  [0.86, "#d8a888"],
  [1, "#180c0e"],
];

const PERCOLATOR: [number, number][] = [
  [0, 0.5],
  [0.05, 0.62],
  [0.1, 0.66],
  [0.8, 0.86],
  [0.9, 0.92],
  [0.96, 1],
  [1, 0.98],
];

function radiusAt(profile: [number, number][], v: number): number {
  for (let i = 1; i < profile.length; i++) {
    const [y1, r1] = profile[i] as [number, number];
    const [y0, r0] = profile[i - 1] as [number, number];
    if (v <= y1) return r0 + ((r1 - r0) * (v - y0)) / Math.max(1e-6, y1 - y0);
  }
  return profile.at(-1)?.[1] ?? 0;
}

function lathe(ctx: Ctx, cx: number, top: number, height: number, maxR: number, profile: [number, number][], material: HTMLCanvasElement) {
  for (let y = 0; y < height; y++) {
    const r = radiusAt(profile, y / height) * maxR;
    if (r < 0.5) continue;
    ctx.drawImage(material, cx - r, top + y, r * 2, 1.2);
  }
}

/** The engraving round the percolator, wrapping as it turns. */
function engraving(): HTMLCanvasElement {
  return cached("percolux-engraving", 512, 96, (c) => {
    c.font = `italic 900 36px ${SHOW}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (const x of [128, 384]) {
      c.fillStyle = "rgba(20,16,12,0.85)";
      c.fillText("Percolux", x, 50);
      c.fillStyle = "rgba(255,255,255,0.5)";
      c.fillText("Percolux", x - 1, 48);
    }
  });
}

function wrapLabel(ctx: Ctx, label: HTMLCanvasElement, cx: number, top: number, r: number, height: number, turn: number) {
  for (let dx = -r + 0.5; dx < r; dx += 1) {
    const angle = Math.asin(clamp(dx / r, -1, 1));
    const u = ((angle / (Math.PI * 2) + turn) % 1 + 1) % 1;
    ctx.globalAlpha = 0.35 + 0.65 * Math.cos(angle);
    ctx.drawImage(label, Math.floor(u * label.width), 0, 1, label.height, cx + dx, top, 1.2, height);
  }
  ctx.globalAlpha = 1;
}

/** Percolux: mirror chrome, a black handle, a glass knob where the coffee perks, and steam in low gravity. */
function percolator(ctx: Ctx, cx: number, base: number, H: number, turn: number, t: number, perk: number) {
  const top = base - H;
  const maxR = H * 0.3;
  ctx.strokeStyle = "#141210";
  ctx.lineWidth = maxR * 0.18;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx + maxR * 0.7, top + H * 0.22);
  ctx.bezierCurveTo(cx + maxR * 1.55, top + H * 0.24, cx + maxR * 1.5, top + H * 0.66, cx + maxR * 0.88, top + H * 0.72);
  ctx.stroke();
  ctx.fillStyle = "#d8c0b4";
  ctx.beginPath();
  ctx.moveTo(cx - maxR * 0.68, top + H * 0.25);
  ctx.quadraticCurveTo(cx - maxR * 1.25, top + H * 0.18, cx - maxR * 1.35, top + H * 0.08);
  ctx.lineTo(cx - maxR * 1.2, top + H * 0.09);
  ctx.quadraticCurveTo(cx - maxR * 0.95, top + H * 0.35, cx - maxR * 0.7, top + H * 0.45);
  ctx.fill();
  lathe(ctx, cx, top, H, maxR, PERCOLATOR, strip("chrome", CHROME));
  wrapLabel(ctx, engraving(), cx, top + H * 0.42, maxR * 0.82, H * 0.16, turn);
  const kr = maxR * 0.32;
  const ky = top - kr * 0.7;
  ctx.fillStyle = "rgba(210,235,240,0.35)";
  ctx.beginPath();
  ctx.ellipse(cx, ky, kr, kr * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  const level = 0.35 + perk * (0.3 + 0.25 * Math.sin(t * 17) * Math.sin(t * 5.3));
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, ky, kr * 0.92, kr * 0.82, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = "#5a2a0c";
  ctx.fillRect(cx - kr, ky + kr * 0.82 - level * kr * 1.7, kr * 2, kr * 2);
  ctx.restore();
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.beginPath();
  ctx.ellipse(cx - kr * 0.35, ky - kr * 0.35, kr * 0.22, kr * 0.12, -0.6, 0, Math.PI * 2);
  ctx.fill();
  if (perk > 0) {
    // In a third of a g, steam takes its time: it rises slowly, and curls.
    for (let i = 0; i < 6; i++) {
      const p = (t * 0.22 + i / 6) % 1;
      const sx = cx - maxR * 1.3 + Math.sin(t * 1.1 + i * 1.7) * maxR * 0.6 * p;
      const sy = top + H * 0.06 - p * H * 0.75;
      ctx.fillStyle = `rgba(255,255,255,${0.2 * (1 - p) * perk})`;
      ctx.beginPath();
      ctx.ellipse(sx, sy, maxR * (0.2 + p * 0.6), maxR * (0.14 + p * 0.35), Math.sin(t + i), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** A slice of bread: a loaf-top slice, golden face, darker crust, a little browning at the edges. */
function slice(ctx: Ctx, w: number, h: number, done: number) {
  const r = w * 0.26;
  ctx.beginPath();
  ctx.moveTo(-w / 2, h / 2 - w * 0.08);
  ctx.lineTo(-w / 2, -h / 2 + r * 0.9);
  // The loaf's domed top: two soft shoulders.
  ctx.arc(-w / 2 + r, -h / 2 + r * 0.9, r, Math.PI, Math.PI * 1.55);
  ctx.quadraticCurveTo(0, -h / 2 - r * 0.35, w / 2 - r * 0.75, -h / 2 - r * 0.02);
  ctx.arc(w / 2 - r, -h / 2 + r * 0.9, r, Math.PI * 1.45, 0);
  ctx.lineTo(w / 2, h / 2 - w * 0.08);
  ctx.quadraticCurveTo(w / 2, h / 2, w / 2 - w * 0.08, h / 2);
  ctx.lineTo(-w / 2 + w * 0.08, h / 2);
  ctx.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - w * 0.08);
  ctx.closePath();
  ctx.fillStyle = blend("#c98a3e", "#7a3c10", done);
  ctx.fill();
  ctx.save();
  ctx.clip();
  // The crumb: golden in the middle, browner toward the crust.
  const crumb = ctx.createRadialGradient(0, 0, w * 0.1, 0, 0, w * 0.62);
  crumb.addColorStop(0, blend("#f6dca0", "#e0a458", done));
  crumb.addColorStop(0.75, blend("#eec27a", "#c27a34", done));
  crumb.addColorStop(1, blend("#c98a3e", "#8a4414", done));
  ctx.fillStyle = crumb;
  ctx.beginPath();
  ctx.ellipse(0, w * 0.02, w * 0.43, h * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  // Its texture: a few pores, always in the same places.
  ctx.fillStyle = `rgba(120,60,20,${0.16 + done * 0.1})`;
  for (let i = 0; i < 14; i++) {
    ctx.beginPath();
    ctx.arc((rand(i + 40) - 0.5) * w * 0.7, (rand(i + 60) - 0.5) * h * 0.75, w * (0.012 + rand(i + 80) * 0.018), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Toast-O-Matic: the habitat's own toaster (the one in the game), as a chrome pack
 * shot. A rounded chrome loaf on a black plinth, rubber caps over the slots, the
 * orange lever, the LED display. The toast sits down in the slots, only its crust
 * showing, until it pops; and then, this being Mars, it floats.
 */
function toaster(ctx: Ctx, cx: number, base: number, H: number, pop: number, sweep: number) {
  const W = H * 1.5;
  const x = cx - W / 2;
  const top = base - H;
  const plinth = H * 0.1;
  const capH = H * 0.085;
  const bodyTop = top + capH * 0.55;
  const bodyBottom = base - plinth;
  const bodyR = H * 0.24;
  const slitY = top + capH * 0.42;
  const popped = pop > 0;

  // The plinth: black, soft-edged, catching a line of light along its top.
  rr(ctx, x - W * 0.05, bodyBottom - 2, W * 1.1, plinth + 2, plinth * 0.35);
  const plinthFill = ctx.createLinearGradient(0, bodyBottom, 0, base);
  plinthFill.addColorStop(0, "#3a2e2e");
  plinthFill.addColorStop(0.2, "#161012");
  plinthFill.addColorStop(1, "#0a0708");
  ctx.fillStyle = plinthFill;
  ctx.fill();

  // The rubber caps over the slots, with a dark slit down each.
  for (const k of [-1, 1]) {
    const sx = cx + k * W * 0.2;
    rr(ctx, sx - W * 0.17, top, W * 0.34, capH * 1.4, capH * 0.45);
    const cap = ctx.createLinearGradient(0, top, 0, top + capH);
    cap.addColorStop(0, "#4a3e3e");
    cap.addColorStop(0.35, "#1c1416");
    cap.addColorStop(1, "#0c0809");
    ctx.fillStyle = cap;
    ctx.fill();
    rr(ctx, sx - W * 0.14, slitY - capH * 0.14, W * 0.28, capH * 0.28, capH * 0.14);
    ctx.fillStyle = "#030202";
    ctx.fill();
    // While it's toasting, the elements glow down in the slot.
    if (!popped) {
      ctx.fillStyle = "rgba(255,120,50,0.55)";
      rr(ctx, sx - W * 0.12, slitY - capH * 0.05, W * 0.24, capH * 0.1, capH * 0.05);
      ctx.fill();
      light(ctx, sx, slitY, W * 0.12, "#ff7a3c", 0.18);
    }
  }

  // The toast: down in the slots (clipped at the slit) until it pops; then up, slowly, tumbling apart.
  const tw = W * 0.27;
  const th = H * 0.64;
  const spring = popped ? settle(clamp(pop / 0.1)) : 0;
  const drift = popped ? easeOut(clamp((pop - 0.08) / 0.92)) : 0;
  for (const k of [-1, 1]) {
    const lift = spring * H * 0.32 + drift * H * (0.82 + k * 0.12);
    const clear = clamp((lift - th * 0.95) / (H * 0.4));
    const tx = cx + k * W * 0.2 + k * drift * W * 0.16;
    const ty = slitY - H * 0.06 - lift + th / 2;
    ctx.save();
    if (clear < 1) {
      ctx.beginPath();
      ctx.rect(x - W, top - H * 3, W * 3, slitY - (top - H * 3));
      ctx.clip();
    }
    ctx.translate(tx, ty);
    ctx.rotate(k * clear * 0.75 + Math.sin(pop * 5 + k) * 0.04 * clear);
    slice(ctx, tw, th, popped ? 0.55 : 0.3);
    ctx.restore();
  }
  // Crumbs, hanging in the low gravity around it.
  if (popped) {
    for (let i = 0; i < 9; i++) {
      const p = clamp(pop * 1.3 - rand(i + 5) * 0.3);
      if (p <= 0) continue;
      ctx.fillStyle = `rgba(150,80,30,${0.8 * (1 - p * 0.5)})`;
      ctx.beginPath();
      ctx.arc(cx + (rand(i) - 0.5) * W * 0.7 * (0.4 + p), slitY - p * H * (0.3 + rand(i + 9) * 0.9), 1.3 + rand(i + 3) * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The body: one rounded chrome loaf, mirror-bright, its ends curving away into shadow.
  rr(ctx, x, bodyTop, W, bodyBottom - bodyTop, bodyR);
  const body = ctx.createLinearGradient(0, bodyTop, 0, bodyBottom);
  CHROME.forEach(([at, color]) => body.addColorStop(at, color));
  ctx.fillStyle = body;
  ctx.fill();
  ctx.save();
  ctx.clip();
  const ends = ctx.createLinearGradient(x, 0, x + W, 0);
  ends.addColorStop(0, "rgba(10,4,6,0.75)");
  ends.addColorStop(0.1, "rgba(10,4,6,0.15)");
  ends.addColorStop(0.2, "rgba(10,4,6,0)");
  ends.addColorStop(0.8, "rgba(10,4,6,0)");
  ends.addColorStop(0.9, "rgba(10,4,6,0.15)");
  ends.addColorStop(1, "rgba(10,4,6,0.75)");
  ctx.fillStyle = ends;
  ctx.fillRect(x, bodyTop, W, bodyBottom - bodyTop);
  // The studio's strip light, travelling across the chrome.
  const hx = x + W * sweep;
  const shine = ctx.createLinearGradient(hx - W * 0.08, 0, hx + W * 0.08, 0);
  shine.addColorStop(0, "rgba(255,255,255,0)");
  shine.addColorStop(0.5, "rgba(255,255,255,0.55)");
  shine.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = shine;
  ctx.fillRect(x, bodyTop, W, bodyBottom - bodyTop);
  // Its top edge, rolling over toward the light.
  ctx.fillStyle = "rgba(255,250,244,0.55)";
  ctx.fillRect(x, bodyTop + H * 0.02, W, H * 0.012);
  ctx.restore();

  // The lever, in its groove: down while it toasts, snapping up when it pops.
  const groove = x + W * 0.86;
  rr(ctx, groove - W * 0.012, bodyTop + H * 0.12, W * 0.024, H * 0.5, W * 0.012);
  ctx.fillStyle = "#140c0e";
  ctx.fill();
  const knobY = bodyTop + H * (0.52 - spring * 0.38);
  rr(ctx, groove - W * 0.1, knobY - H * 0.035, W * 0.12, H * 0.07, H * 0.025);
  const knob = ctx.createLinearGradient(0, knobY - H * 0.035, 0, knobY + H * 0.035);
  knob.addColorStop(0, "#ff9a6a");
  knob.addColorStop(0.45, "#e2552a");
  knob.addColorStop(1, "#8a2a10");
  ctx.fillStyle = knob;
  ctx.fill();

  // The display, like every panel in the habitat.
  const dw = W * 0.42;
  const dh = H * 0.2;
  const dx = cx - dw / 2 - W * 0.03;
  const dy = bodyTop + H * 0.36;
  rr(ctx, dx - 3, dy - 3, dw + 6, dh + 6, 6);
  ctx.fillStyle = "#2a2224";
  ctx.fill();
  rr(ctx, dx, dy, dw, dh, 4);
  ctx.fillStyle = "#0c0a0a";
  ctx.fill();
  const label = popped ? "READY" : "TOASTING";
  const led = fit(ctx, label, (size) => `800 ${size}px ${SANS}`, dw * 0.84, Math.round(H * 0.11), 6);
  ctx.font = `800 ${led}px ${SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = popped ? "#9dffb0" : "#ff9a7a";
  ctx.fillText(label, dx + dw / 2, dy + dh / 2 + 1);
  light(ctx, dx + dw / 2, dy + dh / 2, dw * 0.45, popped ? "#9dffb0" : "#ff9a7a", 0.18);
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fillRect(dx, dy, dw, dh * 0.4);

  // The name, engraved above it.
  ctx.font = `italic 900 ${Math.round(H * 0.1)}px ${SHOW}`;
  ctx.fillStyle = "rgba(30,16,14,0.7)";
  ctx.fillText("Toast-O-Matic", cx - W * 0.03, bodyTop + H * 0.24);
  ctx.fillStyle = "rgba(255,250,240,0.5)";
  ctx.fillText("Toast-O-Matic", cx - W * 0.03 - 1, bodyTop + H * 0.24 - 1);
}

/** The habitat's kitchen, softly out of focus behind the product: painted once. */
function kitchen(ctx: Ctx, w: number, h: number, name: ArtName = "kitchen.jpg") {
  const layer = cached(`soft-${name}-${w}x${h}`, w, h, (c) => {
    const image = art(name);
    if (!image) return;
    c.filter = "blur(3px) brightness(0.72) saturate(1.1)";
    cover(c, image, -6, -6, w + 12, h + 12, 0.5, 0.45, 1.1);
    c.filter = "none";
  });
  ctx.drawImage(layer, 0, 0);
}

/** A photograph from the habitat, drifting slowly, as a rostrum camera would film it. */
function photo(ctx: Ctx, w: number, h: number, name: ArtName, fx: number, fy: number, zoom: number) {
  const image = art(name);
  if (image) cover(ctx, image, 0, 0, w, h, fx, fy, zoom);
  else {
    ctx.fillStyle = "#2a1610";
    ctx.fillRect(0, 0, w, h);
  }
}

/** The rover, on its turntable: the game's own eight frames of it turning. */
function rover(ctx: Ctx, x: number, base: number, size: number, turn: number) {
  const frame = ((Math.floor(turn * 8) % 8) + 8) % 8;
  const image = art(`rover-${frame}.png` as ArtName);
  if (!image) return;
  // The sprite has room round it: its wheels sit about three-quarters of the way down.
  ctx.drawImage(image, x - size / 2, base - size * 0.76, size, size);
}


/** Something standing on the lacquered floor: its shadow, its reflection, then itself. */
function onFloor(ctx: Ctx, x: number, floor: number, width: number, draw: () => void) {
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.beginPath();
  ctx.ellipse(x, floor, width * 0.45, width * 0.06, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.globalAlpha = 0.2;
  ctx.translate(0, floor * 2);
  ctx.scale(1, -1);
  draw();
  ctx.restore();
  draw();
}

function caption(ctx: Ctx, w: number, h: number, text: string, alpha: number) {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#14101ee6";
  ctx.fillRect(0,h*.766,w,h*.24);
  headline(ctx,text,w/2,h*.872,w*.83,h*.064);
  ctx.globalAlpha = 1;
}


/** The product itself, standing at (x, floor), `size` tall, for the hero shots and the end card. */
function product(ctx: Ctx, id: Id, x: number, floor: number, size: number, t: number, feature: number) {
  if (id === "rover") rover(ctx, x, floor, size, t * 0.35);
  else if (id === "toast") toaster(ctx, x, floor, size * 0.6, feature, ((t * 0.3) % 1.4) - 0.2);
  else percolator(ctx, x, floor, size * 0.78, 0.2 + t * 0.05, t, feature);
}

/** One beat of the film, at time `t` seconds into it. */
function beat(ctx: Ctx, w: number, h: number, id: Id, beatIndex: number, t: number, clock: number) {
  const look = LOOK[id];
  // The appliances open on the problem (the habitat's own photo), then reveal the product.
  const index = id !== "rover" && beatIndex < 2 ? 1 - beatIndex : beatIndex;
  const tall = h > w;
  const floor = h * 0.725;
  const size = Math.min(w*.49,h*.5);
  if (index === 0) {
    // The close-up: the chrome (or the rover's paint) drifting past the lens, the habitat behind.
    if (id === "rover") {
      kitchen(ctx, w, h, "rover-bay.jpg");
      ctx.save();
      const zoom = 2.45 - easeOut(t/2.3)*1.25;
      ctx.translate(w / 2, h / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-w / 2 + (t - 1.7) * 8, -h * 0.5);
      rover(ctx, w / 2, h * 0.7, h * 0.5, 0.25);
      ctx.restore();
    } else {
      kitchen(ctx, w, h);
      ctx.save();
      const zoom = 2.55 - easeOut(t/2.2)*1.33;
      const fy = id === "toast" ? floor - size * 0.28 : floor - size * 0.45;
      ctx.translate(w / 2, h / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-w / 2 + (t - 1.7) * 9, -fy);
      product(ctx, id, w / 2, floor, size, t, 0);
      ctx.restore();
      light(ctx, w * (0.15 + t * 0.22), h * 0.4, w * 0.2, "#ffffff", 0.3);
    }
    caption(ctx, w, h, id === "rover" ? CAPTIONS[id][0] : CAPTIONS[id][1], easeOut((t - 0.13) / 0.4) * (1 - easeOut((t - 2.8) / 0.5)));
  } else if (index === 1) {
    // The problem, in the habitat's own pictures; or the rover, on the turntable in its bay.
    if (id === "rover") {
      kitchen(ctx, w, h, "rover-bay.jpg");
      ctx.fillStyle = "rgba(255,255,255,0.1)";
      ctx.beginPath();
      ctx.ellipse(w / 2, floor, w * 0.22, h * 0.04, 0, 0, Math.PI * 2);
      ctx.fill();
      onFloor(ctx, w / 2, floor, h * 0.56, () => rover(ctx, w / 2, floor, h * (tall ? 0.4 : 0.56), 0.1 + t * 0.42));
    } else {
      photo(ctx, w, h, id === "toast" ? "toaster-smoke.jpg" : "coffee-err.jpg", id === "toast" ? 0.6 : 0.53, id === "toast" ? 0.5 : 0.32, (id === "toast" ? 1.35 : 1.7) - t * 0.08);
      // Pimm, at breakfast: a double-take, then a long face.
      const pimmH = tall ? h * 0.34 : h * 0.58;
      const sinks = easeOut((t - 0.3) / 0.6);
      drawPimm(ctx, tall ? w * 0.2 : w * 0.15, h * 1.02 + (1 - sinks) * pimmH * 0.6, pimmH, "slump", t - 0.3, clock, false, false, [0.9, -0.3], t < 0.9 ? "shocked" : "sad");
    }
    caption(ctx, w, h, id === "rover" ? CAPTIONS[id][1] : CAPTIONS[id][0], easeOut((t - 0.15) / 0.42) * (1 - easeOut((t - 3.6) / 0.5)));
  } else if (index === 2) {
    // The moment, on Mars: the rover heads out into the dusk; the toast floats; the steam takes its time.
    if (id === "rover") {
      photo(ctx, w, h, "mars-wide.jpg", 0.35 + t * 0.03, 0.6, 1.35);
      const x = -w * 0.2 + easeInOut(t / 3) * w * 1.3;
      const base = h * 0.735 + Math.sin(t * 14) * 1.5;
      for (let i = 0; i < 14; i++) {
        const age = (t * 3 + i * 0.3) % 1.2;
        ctx.fillStyle = `rgba(210,140,100,${0.35 * (1 - age / 1.2)})`;
        ctx.beginPath();
        ctx.arc(x - h * 0.12 - age * h * 0.25, base - age * h * 0.08, h * (0.02 + age * 0.05), 0, Math.PI * 2);
        ctx.fill();
      }
      rover(ctx, x, base, h * 0.36, 0.25);
    } else {
      kitchen(ctx, w, h);
      const feature = id === "toast" ? clamp((t - 0.5) / 2.6) : clamp(t / 0.6);
      const px = tall ? w * 0.42 : w * 0.44;
      onFloor(ctx, px, floor, size, () => product(ctx, id, px, floor, size, clock, feature));
      // Pimm, watching it happen: holding his breath, then over the moon, his eyes on the toast.
      const pimmH = tall ? size * 0.72 : size * 0.95;
      const pimmX = tall ? w * 0.82 : w * 0.8;
      const popped = id === "toast" ? t > 0.5 : t > 0.4;
      const since = t - (id === "toast" ? 0.5 : 0.4);
      const gaze: [number, number] = id === "toast" && popped ? [-0.9, -0.4 - clamp(since / 2) * 0.6] : [-0.9, 0.1];
      const face = !popped ? "nervous" : since < 0.5 ? "excited" : id === "toast" && since > 2 ? "wink" : "delighted";
      drawPimm(ctx, pimmX, floor + h * 0.02, pimmH, popped ? "cheer" : "lean", popped ? since : t, clock, false, false, gaze, face);
      if (since > 0.9) bubble(ctx, pimmX - pimmH * 0.1, floor - pimmH * 1.12, tall ? w * 0.4 : w * 0.26, id === "toast" ? "It floats!" : "Ahh. Perfect.", since - 0.9, pimmX - pimmH * 0.12, floor - pimmH * 0.88);
      if (id === "toast" && t > 0.5 && t < 1.2) for (let i = 0; i < 6; i++) light(ctx, px + (rand(i) - 0.5) * w * 0.25, floor - size * 0.5 - rand(i + 4) * h * 0.1, 9, "#fff6d0", 0.7);
    }
    caption(ctx, w, h, CAPTIONS[id][2], easeOut((t - 0.18) / 0.45));
  } else {
    const sponsor = sponsors.find(s=>s.id===id)!;
    const unit = Math.min(w,h);
    ctx.fillStyle = look.base; ctx.fillRect(0,0,w,h);
    rays(ctx,w*.5,h*.52,w+h,t*.09,look.ray);
    label(ctx,"A R E S   •   C O M P A N Y   S T O R E",w/2,h*.098,w*.78,h*.034,paper);
    const reveal = settle(t/.48);
    ctx.save();
    ctx.translate(w/2,h*.232); ctx.rotate(-.06); ctx.scale(reveal,reveal);
    label(ctx,sponsor.brand,2,4,w*.82,h*.136,ink,"title");
    label(ctx,sponsor.brand,0,0,w*.82,h*.136,paper,"title");
    ctx.restore();
    const scale = Math.min(w*.58,h*(id==="rover" ? .52 : .47));
    const x = w*.405;
    const floor = h*.718;
    light(ctx,x,h*.51,unit*.4,"#ffe7aa",.39);
    onFloor(ctx,x,floor,scale,()=>product(ctx,id,x,floor,scale,t,0));
    if (t>.44) {
      const pop = settle((t-.44)/.33);
      const radius=unit*.132;
      ctx.save(); ctx.translate(w*.769,h*.465); ctx.rotate(.145); ctx.scale(pop,pop);
      ctx.beginPath();
      for(let i=0;i<44;i++){
        const r = radius*(i%2?1:1.14), a = i*Math.PI/22;
        ctx.lineTo(r*Math.cos(a),r*Math.sin(a));
      }
      ctx.closePath(); ctx.fillStyle=gold; ctx.fill();
      label(ctx,sponsor.price.split(" ")[1]!,0,-radius*.16,radius*1.64,radius*.72,ink,"title");
      label(ctx,"CREDITS",0,radius*.44,radius*1.53,radius*.3,ink);
      ctx.restore();
    }
    ctx.fillStyle=ink;ctx.fillRect(0,h*.754,w,h*.246);
    stripe(ctx,w,h*.746,h*.008);
    label(ctx,look.promise,w/2,h*.834,w*.84,h*.072,paper,"title");
    label(ctx,look.terms,w/2,h*.913,w*.82,h*.036,gold);
  }
}

/** A product film, from the moment it starts rolling. Ad channels run theirs on a loop. */
export function adScene(index: number, startedAt: number | null, loop = false): Scene {
  const id = (sponsors[index % sponsors.length]?.id ?? "rover") as Id;
  return {
    id: `ad-${id}-${startedAt ?? "held"}`,
    draw(ctx, w, h, now) {
      const elapsed = startedAt === null ? 0 : now - startedAt;
      const ms = loop ? elapsed % (AD_MS + 150) : elapsed;
      const clamped = clamp(ms, 0, AD_MS - 1);
      let index = AD_AT.findIndex((at, i) => clamped >= at && clamped < at + (AD_BEATS[i] ?? 0));
      if (index < 0) index = AD_BEATS.length - 1;
      const t = (clamped - (AD_AT[index] ?? 0)) / 1000;
      const clock = now / 1000;
      // The print weaves very slightly in the gate.
      ctx.save();
      ctx.translate(Math.sin(clock * 1.3) * 0.4, Math.sin(clock * 1.7) * 0.5);
      beat(ctx, w, h, id, index, t, clock);
      const edge = Math.min(t, ((AD_BEATS[index] ?? 0)/1000)-t);
      if (edge < .105 && index < 3) {
        ctx.fillStyle = `rgba(22,10,20,${1-easeOut(edge/.105)})`;
        ctx.fillRect(-1,-1,w+2,h+2);
      }
      ctx.restore();
      // A faded print: warm, lifted, a little tired.
      ctx.fillStyle = "rgba(255,220,170,0.06)";
      ctx.fillRect(0, 0, w, h);
      const frame = Math.floor(clock * 24);
      if (rand(frame) > 0.7) {
        ctx.fillStyle = rand(frame + 1) > 0.5 ? "rgba(255,255,255,0.5)" : "rgba(0,0,0,0.5)";
        ctx.fillRect(rand(frame + 2) * w, rand(frame + 3) * h, 1 + rand(frame + 4) * 2, 1 + rand(frame + 5) * 2);
      }
      return true;
    },
  };
}
