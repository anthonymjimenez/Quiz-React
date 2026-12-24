import { openingSponsor } from "../content/sponsor";
import { art, type ArtName, cover } from "./art";
import { bubble, drawPimm } from "./host";
import { clamp, type Ctx, easeInOut, easeOut, fit, light, rand, rr, SANS, type Scene, settle } from "./paint";

/**
 * The show's sponsor: The Last Dev Team on Mars, in a sponsored segment built from the
 * game's own art and in its own friendly style. Who they are, what the game is
 * (an open-world Mars simulator where you start as the intern and end up the
 * boss, managing the crew and making the tough calls), and where to play it.
 */

/** Each beat of the segment: when it starts, in seconds. The last runs to the end. */
export const CLOSE_AT_MS = 13400;
const BEATS = [0, 2.8, 5.4, 8.4, 11, CLOSE_AT_MS / 1000];
export const BILLBOARD_MS = 16500;
const CUT_SECONDS = 0.18;

const ORANGE = "#f26a1b";

/** Chunky, glossy lettering, like a plastic toy: a deep extrusion, a warm face, a shine across the top. */
function toyType(ctx: Ctx, text: string, x: number, y: number, size: number, face: [string, string], depth: string, align: CanvasTextAlign = "left") {
  ctx.font = `900 ${size}px ${SANS}`;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  for (let k = 7; k >= 1; k--) {
    ctx.fillStyle = depth;
    ctx.fillText(text, x + k * size * 0.008, y + k * size * 0.012);
  }
  const g = ctx.createLinearGradient(0, y - size * 0.8, 0, y);
  g.addColorStop(0, face[0]);
  g.addColorStop(1, face[1]);
  ctx.fillStyle = g;
  ctx.fillText(text, x, y);
  const width = ctx.measureText(text).width;
  const left = align === "center" ? x - width / 2 : x;
  ctx.save();
  ctx.beginPath();
  ctx.rect(left - 4, y - size * 0.78, width + 8, size * 0.26);
  ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** The announcer's line, as a lower third in the game's friendly type. */
function announce(ctx: Ctx, w: number, h: number, text: string, t: number) {
  const a = easeOut((t - 0.25) / 0.5);
  if (a <= 0) return;
  const size = fit(ctx, text, (s) => `800 ${s}px ${SANS}`, w * 0.8, Math.round(h * 0.052), 9);
  ctx.font = `800 ${size}px ${SANS}`;
  const tw = ctx.measureText(text).width;
  const bw = tw + h * 0.08;
  const bh = h * 0.09;
  const x = w / 2 - bw / 2;
  const y = h * 0.84 - (1 - a) * 10;
  ctx.globalAlpha = a;
  ctx.fillStyle = "rgba(20,10,24,0.72)";
  rr(ctx, x, y, bw, bh, bh / 2);
  ctx.fill();
  ctx.fillStyle = ORANGE;
  rr(ctx, x + bh * 0.25, y + bh * 0.3, bh * 0.4, bh * 0.4, bh * 0.2);
  ctx.fill();
  ctx.fillStyle = "#fff6ea";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + bh * 0.85, y + bh / 2 + 1);
  ctx.globalAlpha = 1;
}

function picture(ctx: Ctx, w: number, h: number, name: ArtName, fx: number, fy: number, zoom: number) {
  const image = art(name);
  if (image) cover(ctx, image, 0, 0, w, h, fx, fy, zoom);
  else {
    ctx.fillStyle = "#2a1840";
    ctx.fillRect(0, 0, w, h);
  }
}

/** The big friendly button. */
function button(ctx: Ctx, label: string, cx: number, cy: number, h: number, pop: number, t: number) {
  ctx.font = `900 ${Math.round(h * 0.045)}px ${SANS}`;
  const bw = ctx.measureText(label).width + h * 0.09;
  const bh = h * 0.095;
  const pulse = 1 + Math.sin(t * 4) * 0.025;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(pop * pulse, pop * pulse);
  ctx.fillStyle = "#7a2a08";
  rr(ctx, -bw / 2, -bh / 2 + 4, bw, bh, bh / 2);
  ctx.fill();
  const face = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2);
  face.addColorStop(0, "#ff9a4a");
  face.addColorStop(1, ORANGE);
  ctx.fillStyle = face;
  rr(ctx, -bw / 2, -bh / 2, bw, bh, bh / 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.3)";
  rr(ctx, -bw / 2 + bh * 0.2, -bh / 2 + bh * 0.1, bw - bh * 0.4, bh * 0.3, bh * 0.15);
  ctx.fill();
  ctx.fillStyle = "#fffaf2";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 0, 1);
  ctx.restore();
  light(ctx, cx, cy, bw * 0.7, ORANGE, 0.25 * pop);
}

/** One beat of the segment, `t` seconds into it. */
function beat(ctx: Ctx, w: number, h: number, index: number, t: number, clock: number) {
  const tall = h > w;
  const pitch = openingSponsor.pitch;
  const [first, second] = openingSponsor.name;
  if (index === 0) {
    // Who's paying for all this.
    picture(ctx, w, h, "home-dusk.jpg", 0.3 + t * 0.03, 0.6, tall ? 1 : 1.08);
    const shade = ctx.createLinearGradient(0, 0, w, 0);
    shade.addColorStop(0, "rgba(20,10,30,0.6)");
    shade.addColorStop(0.65, "rgba(20,10,30,0.1)");
    shade.addColorStop(1, "rgba(20,10,30,0)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);
    const intro = easeOut((t - 0.2) / 0.7);
    ctx.globalAlpha = intro;
    const introSize = fit(ctx, openingSponsor.intro, (s) => `600 ${s}px ${SANS}`, tall ? w * 0.86 : w * 0.56, Math.round(h * 0.05), 10);
    ctx.font = `600 ${introSize}px ${SANS}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff6ea";
    ctx.fillText(openingSponsor.intro, w * 0.07, h * 0.18);
    ctx.globalAlpha = 1;
    const size = fit(ctx, first, (s) => `900 ${s}px ${SANS}`, tall ? w * 0.86 : w * 0.6, Math.round(h * 0.14), 14);
    const drop1 = settle((t - 0.7) / 0.6);
    if (drop1 > 0) {
      ctx.save();
      ctx.globalAlpha = clamp(drop1 * 2);
      ctx.translate(0, (1 - drop1) * -h * 0.2);
      toyType(ctx, first, w * 0.07, h * 0.4, size, ["#fffdf6", "#ffd9b0"], "#8a3a14");
      ctx.restore();
    }
    const drop2 = settle((t - 1.1) / 0.6);
    if (drop2 > 0) {
      ctx.save();
      ctx.globalAlpha = clamp(drop2 * 2);
      ctx.translate(0, (1 - drop2) * -h * 0.2);
      toyType(ctx, second, w * 0.07, h * 0.4 + size * 1.02, size * 0.86, ["#ffb070", ORANGE], "#6a2408");
      ctx.restore();
    }
    const walk = easeOut((t - 0.3) / 1.5);
    const pimmX = tall ? w * 0.72 : w * (1.12 - walk * 0.3);
    const pimmH = tall ? h * 0.28 : h * 0.5;
    drawPimm(ctx, pimmX, h * 0.95, pimmH, "wave", t, clock, false, t > 1.8 && t < 2.6);
  } else if (index === 1) {
    // The game: the whole of Mars, open.
    picture(ctx, w, h, "world.jpg", 0.35 + t * 0.04, 0.45 + t * 0.02, 1.5 - t * 0.06);
    // A little rover, out exploring on the map.
    const image = art("rover-2.png");
    if (image) ctx.drawImage(image, w * (0.3 + t * 0.08) - h * 0.06, h * 0.55 - h * 0.1, h * 0.12, h * 0.12);
    announce(ctx, w, h, pitch.world, t);
  } else if (index === 2) {
    // You were the intern, for about a second: the game opens on your promotion. The badge flips.
    picture(ctx, w, h, "inside.jpg", 0.5, 0.5, 1.4 + t * 0.04);
    ctx.fillStyle = "rgba(30,12,20,0.55)";
    ctx.fillRect(0, 0, w, h);
    const you = art("you.png");
    const PROMOTED = 0.9;
    const promoted = t > PROMOTED;
    const hop = promoted ? Math.max(0, Math.sin((t - PROMOTED) * Math.PI * 2.5)) * (1 - clamp((t - PROMOTED) / 1)) : 0;
    if (you) {
      const ph = h * 0.6;
      const pw = ph * (you.naturalWidth / you.naturalHeight);
      ctx.drawImage(you, w / 2 - pw / 2, h * 0.76 - ph - hop * h * 0.06, pw, ph);
    }
    // The badge, flipping over at the promotion.
    const flip = clamp((t - PROMOTED + 0.2) / 0.35);
    const scaleY = Math.abs(Math.cos(flip * Math.PI));
    const label = flip < 0.5 ? "INTERN" : "THE BOSS";
    ctx.save();
    ctx.translate(w / 2 + h * 0.24, h * 0.56);
    ctx.rotate(0.08);
    ctx.scale(1, Math.max(0.05, scaleY));
    ctx.font = `900 ${Math.round(h * 0.05)}px ${SANS}`;
    const bw = ctx.measureText(label).width + h * 0.06;
    ctx.fillStyle = flip < 0.5 ? "#e9e2d6" : "#f5b301";
    rr(ctx, -bw / 2, -h * 0.045, bw, h * 0.09, 8);
    ctx.fill();
    ctx.fillStyle = "#2a140a";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 0, 2);
    ctx.restore();
    if (promoted && t < PROMOTED + 1.1) for (let i = 0; i < 8; i++) light(ctx, w / 2 + (rand(i) - 0.5) * h * 0.5, h * (0.3 + rand(i + 3) * 0.3), 8, "#fff3a0", (1 - (t - PROMOTED)) * 0.9);
    // The game's own day counter, so there's no mistaking when this happens.
    const stamp = settle((t - 0.1) / 0.4);
    if (stamp > 0) {
      ctx.save();
      ctx.translate(w * 0.06 + h * 0.12, h * 0.12);
      ctx.rotate(-0.06);
      ctx.scale(stamp, stamp);
      ctx.font = `900 ${Math.round(h * 0.04)}px ${SANS}`;
      const label = "SOL 1 · DAY ONE";
      const sw = ctx.measureText(label).width + h * 0.05;
      ctx.fillStyle = "rgba(20,10,24,0.8)";
      rr(ctx, -h * 0.12, -h * 0.035, sw, h * 0.07, h * 0.035);
      ctx.fill();
      ctx.fillStyle = ORANGE;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(label, -h * 0.12 + h * 0.025, 1);
      ctx.restore();
    }
    announce(ctx, w, h, promoted ? pitch.boss : pitch.intern, promoted ? t - PROMOTED + 0.25 : t + 0.25);
  } else if (index === 3) {
    // The crew: each of them, popping up to say hello.
    picture(ctx, w, h, "inside.jpg", 0.5, 0.45, 1.1);
    ctx.fillStyle = "rgba(30,12,20,0.45)";
    ctx.fillRect(0, 0, w, h);
    const crew: ArtName[] = ["crew-jo.png", "crew-sana.png", "you.png", "wick.png", "crew-priya.png", "crew-marcus.png", "crew-okafor.png"];
    const n = crew.length;
    crew.forEach((name, i) => {
      const image = art(name);
      if (!image) return;
      const pop = settle((t - 0.15 - i * 0.12) / 0.5);
      if (pop <= 0) return;
      const ch = Math.min(h * (tall ? 0.22 : 0.36), (w / n) * 1.45) * pop;
      const cw = ch * (image.naturalWidth / image.naturalHeight);
      const x = w * (0.08 + ((i + 0.5) / n) * 0.84);
      const bob = Math.sin(clock * 3 + i) * h * 0.005;
      ctx.drawImage(image, x - cw / 2, h * 0.72 - ch + bob, cw, ch);
    });
    announce(ctx, w, h, pitch.crew, t);
  } else if (index === 4) {
    // The tough calls: the oxygen alarm, and a choice to make.
    picture(ctx, w, h, "oxygen-alert.jpg", 0.42, 0.45, 1.3 + t * 0.05);
    const flash = Math.floor(clock * 3) % 2 ? 0.18 : 0;
    ctx.fillStyle = `rgba(255,40,20,${flash})`;
    ctx.fillRect(0, 0, w, h);
    const card = easeOut((t - 0.5) / 0.5);
    if (card > 0) {
      const cw = w * (tall ? 0.8 : 0.42);
      const chh = h * 0.28;
      const cx = tall ? w * 0.1 : w * 0.52;
      const cy = h * 0.28 + (1 - card) * 20;
      ctx.globalAlpha = card;
      ctx.fillStyle = "rgba(255,250,240,0.95)";
      rr(ctx, cx, cy, cw, chh, 14);
      ctx.fill();
      ctx.fillStyle = "#2a140a";
      ctx.font = `800 ${Math.round(h * 0.04)}px ${SANS}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("Oxygen’s low. What do you fix first?", cx + 16, cy + chh * 0.25, cw - 32);
      ["Oxygen", "The toaster"].forEach((choice, i) => {
        const bx = cx + 16 + i * (cw - 32) * 0.52;
        const bw2 = (cw - 32) * 0.46;
        const chosen = t > 1.6 && i === 0;
        ctx.fillStyle = chosen ? ORANGE : "#e9e2d6";
        rr(ctx, bx, cy + chh * 0.5, bw2, chh * 0.34, 10);
        ctx.fill();
        ctx.fillStyle = chosen ? "#fffaf2" : "#2a140a";
        ctx.textAlign = "center";
        ctx.fillText(choice, bx + bw2 / 2, cy + chh * 0.67);
        ctx.textAlign = "left";
      });
      ctx.globalAlpha = 1;
    }
    announce(ctx, w, h, pitch.calls, t);
  } else {
    // The close: the name, the button, Pimm.
    picture(ctx, w, h, "mars-wide.jpg", 0.35, 0.55, 1.15 + t * 0.02);
    ctx.fillStyle = "rgba(20,10,30,0.35)";
    ctx.fillRect(0, 0, w, h);
    const size = fit(ctx, first, (s) => `900 ${s}px ${SANS}`, tall ? w * 0.86 : w * 0.56, Math.round(h * 0.13), 14);
    const land = settle(t / 0.6);
    ctx.save();
    ctx.globalAlpha = clamp(land * 2);
    ctx.translate(0, (1 - land) * -h * 0.1);
    toyType(ctx, first, tall ? w / 2 : w * 0.36, h * 0.3, size, ["#fffdf6", "#ffd9b0"], "#8a3a14", "center");
    toyType(ctx, second, tall ? w / 2 : w * 0.36, h * 0.3 + size * 1.02, size * 0.86, ["#ffb070", ORANGE], "#6a2408", "center");
    ctx.restore();
    const pop = settle((t - 0.7) / 0.5);
    if (pop > 0) button(ctx, openingSponsor.tagline.toUpperCase(), tall ? w / 2 : w * 0.36, h * 0.3 + size * 1.02 + h * 0.16, h, pop, clock);
    const pimmX = tall ? w * 0.76 : w * 0.8;
    const pimmH = tall ? h * 0.28 : h * 0.52;
    drawPimm(ctx, pimmX, h * 0.97, pimmH, t > 0.5 ? "cheer" : "wave", t - 0.5, clock, false, t > 1 && t < 2);
    if (t > 1) bubble(ctx, tall ? w * 0.34 : pimmX, tall ? h * 0.76 : h * 0.31, tall ? w * 0.42 : w * 0.24, pitch.close, t - 1, pimmX - pimmH * 0.05, h * 0.97 - pimmH * 0.9);
  }
}

export function billboardScene(startedAt: number): Scene {
  return {
    id: `billboard-${startedAt}`,
    draw(ctx, w, h, now) {
      const t = (now - startedAt) / 1000;
      const clock = now / 1000;
      let index = BEATS.findIndex((at, i) => t >= at && t < (BEATS[i + 1] ?? Infinity));
      if (index < 0) index = 0;
      const local = t - (BEATS[index] ?? 0);
      beat(ctx, w, h, index, local, clock);
      // Fade through the projector's shutter without double-exposing two captions.
      const toNext = (BEATS[index + 1] ?? Infinity) - t;
      const edge = Math.min(index > 0 ? local : Infinity, toNext);
      if (edge < CUT_SECONDS) {
        ctx.fillStyle = `rgba(24, 12, 22, ${1 - easeInOut(edge / CUT_SECONDS)})`;
        ctx.fillRect(0, 0, w, h);
      }
      return true;
    },
  };
}
