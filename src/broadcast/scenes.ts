import { episodeTitle } from "../game/episode";
import { prefersReducedMotion } from "../tv/reducedMotion";
import type { Rating } from "../game/scoring";
import { blend, bulbFrame, cached, clamp, type Ctx, easeInOut, easeOut, fit, fitLines, light, rand, rr, SANS, type Scene, settle, SHOW } from "./paint";
import { art, cover } from "./art";
import { bubble, drawPimm } from "./host";
import { drawContestant } from "./contestants";
import { drawSet } from "./set";

/** A sunburst of alternating rays, turning slowly. */
function sunburst(ctx: Ctx, w: number, h: number, cx: number, cy: number, a: string, b: string, turn: number, rays = 28) {
  ctx.fillStyle = a;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = b;
  const R = Math.hypot(w, h);
  for (let i = 0; i < rays; i += 2) {
    const a0 = turn + (i / rays) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, R, a0, a0 + (Math.PI * 2) / rays);
    ctx.closePath();
    ctx.fill();
  }
  // Light from the middle, falling off to the corners.
  const fall = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.6);
  fall.addColorStop(0, "rgba(255,250,235,0.25)");
  fall.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = fall;
  ctx.fillRect(0, 0, w, h);
}


/** The logo, lettered once in two states: tubes dark, and tubes lit. Text is expensive; pictures of it aren't. */
let lastLogo: { size: number; sprites: ReturnType<typeof paintLogo> } | undefined;
function logoSprites(size: number) {
  if (!lastLogo || lastLogo.size !== size) lastLogo = { size, sprites: paintLogo(size) };
  return lastLogo.sprites;
}

function paintLogo(size: number) {
  const text = "Pimm’s Quiz";
  const probe = document.createElement("canvas").getContext("2d");
  if (!probe) return null;
  probe.font = `italic 900 ${size}px ${SHOW}`;
  const widths = [...text].map((ch) => probe.measureText(ch).width);
  const total = probe.measureText(text).width;
  const w = Math.ceil(total + size * 0.3);
  const h = Math.ceil(size * 1.5);
  const paint = (lit: boolean) =>
    cached(`logo-${lit}-${size}`, w, h, (ctx) => {
      ctx.font = `italic 900 ${size}px ${SHOW}`;
      ctx.textBaseline = "middle";
      if (!lit) {
        for (let k = 5; k >= 1; k--) {
          ctx.fillStyle = blend("#3a0808", "#8a1a0c", k / 5);
          ctx.fillText(text, size * 0.1 + k * size * 0.012, h / 2 + k * size * 0.016);
        }
      }
      ctx.fillStyle = lit ? "#fff6ee" : "#ffc580";
      ctx.fillText(text, size * 0.1, h / 2);
    });
  return { dark: paint(false), lit: paint(true), widths, w, h };
}

/** The logo in neon script, one letter at a time: each flickers on, and the lot holds with a hum. */
function neonLogo(ctx: Ctx, x: number, y: number, size: number, cycle: number, t: number) {
  const sprites = logoSprites(size);
  if (!sprites) return;
  const left = x - sprites.w / 2;
  const top = y - sprites.h / 2;
  ctx.drawImage(sprites.dark, left, top);
  let cx = left + size * 0.1;
  sprites.widths.forEach((width, i) => {
    const on = cycle - 0.15 - i * 0.11;
    let level = on < 0 ? 0 : on < 0.18 ? (rand(i + Math.floor(t * 30)) > 0.5 ? 1 : 0.2) : 1;
    if (cycle > 6.2 && cycle < 6.9) level = Math.floor(cycle * 8) % 2 ? 1 : 0.25;
    level *= 0.93 + 0.07 * Math.sin(t * 13 + i);
    if (level > 0.05) {
      ctx.globalAlpha = level;
      ctx.drawImage(sprites.lit, cx - left, 0, width + 1, sprites.h, cx, top, width + 1, sprites.h);
      ctx.globalAlpha = 1;
    }
    cx += width;
  });
  // One glow for the whole sign, breathing with how much of it is lit.
  const lit = clamp((cycle - 0.15) / (sprites.widths.length * 0.11));
  light(ctx, x, y, sprites.w * 0.7, "#ff5a3c", 0.3 * lit);
}

/** The show open: the studio in full cry, the logo lighting up, tonight's episode on the board. */
export function titleScene(channel: number | string): Scene {
  const palette = { a: "#e0206e", b: "#f26a1b", deep: "#4d0a33" };
  return {
    id: `title-${channel}`,
    draw(ctx, w, h, now) {
      const t = now / 1000;
      const cycle = prefersReducedMotion() ? 2.8 : t % 10;
      const tall = h > w;
      ctx.save();
      // The camera breathes in and out on a crane.
      const zoom = 1.015 + Math.sin(t * 0.25) * 0.012;
      ctx.translate(w / 2, h * 0.5);
      ctx.scale(zoom, zoom);
      ctx.translate(-w / 2 + Math.sin(t * 0.17) * 4, -h * 0.5);
      drawSet(ctx, w, h, palette, { cue: cycle > 6.2 && cycle < 6.9 ? "win" : "open", since: cycle - 6.2, t });

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(255,238,220,0.85)";
      const station = `K M R S   ·   C H A N N E L   ${channel}   P R E S E N T S`;
      fit(ctx, station, (size) => `800 ${size}px ${SANS}`, w * 0.75, Math.round(h * 0.029), 9);
      ctx.fillText(station, w / 2, h * 0.125);
      const logoSize = fit(ctx, "Pimm’s Quiz", (size) => `italic 900 ${size}px ${SHOW}`, w * 0.81, Math.round(h * 0.158), 14);
      neonLogo(ctx, w / 2, h * 0.244, logoSize, cycle, t);
      ctx.fillStyle = "#ffead4";
      const tagline = "Four questions. One very long shift.";
      fit(ctx, tagline, (size) => `italic 600 ${size}px ${SHOW}`, w * 0.8, Math.round(h * 0.039), 10);
      ctx.fillText(tagline, w / 2, h * 0.36);

      // Tonight's episode, on a lit marquee board.
      const bw = w * (tall ? 0.8 : 0.58);
      const bh = Math.min(h * .15, w * .248);
      const bx = (w - bw) / 2;
      const by = h * 0.43;
      rr(ctx, bx, by, bw, bh, 8);
      const board = ctx.createLinearGradient(0, by, 0, by + bh);
      board.addColorStop(0, "#fff8e6");
      board.addColorStop(1, "#ecd9b0");
      ctx.fillStyle = board;
      ctx.fill();
      light(ctx, w / 2, by + bh / 2, bw * 0.55, "#fff0d0", 0.25);
      bulbFrame(ctx, bx - 6, by - 6, bw + 12, bh + 12, 14, 2.4, (i) => ((i + Math.floor(t * 6)) % 2 ? 1 : 0.35));
      ctx.fillStyle = "#b8124f";
      ctx.font = `800 ${Math.round(bh * 0.17)}px ${SANS}`;
      ctx.fillText("T O N I G H T ,   I N   F U L L   C O L O R", w / 2, by + bh * 0.3, bw * 0.86);
      ctx.fillStyle = "#1d140b";
      fit(ctx, episodeTitle, (s) => `900 ${s}px ${SHOW}`, bw * 0.9, Math.round(bh * 0.4), 10);
      ctx.fillText(episodeTitle, w / 2, by + bh * 0.66);

      // Keep the conversation on the floor, clear of the marquee at every aspect ratio.
      const inset = tall ? 0.21 : 0.16;
      const height = Math.min(w * 0.41, h * 0.405);
      const beat = cycle < 3.5 ? 0 : cycle < 6.3 ? 1 : 2;
      const since = cycle - [0.75, 3.5, 6.3][beat]!;
      const wick = beat === 1;
      const speaker = wick ? inset : 1 - inset;
      const line = ["Ready, Wick?", "Is this paid?", "In toast."][beat]!;
      drawContestant(ctx, "wick.png", w * inset, h * 0.98, height * 0.93, wick ? "watch" : beat === 2 ? "lose" : "idle", since, t, 1);
      drawPimm(ctx, w * (1 - inset), h * 0.98, height, beat === 2 ? "cheer" : "wave", Math.max(0, since), t, false, !wick && since > 0 && since < 1);
      if (since > 0 && cycle < 9) {
        bubble(ctx, w / 2, h * 0.74, Math.min(tall ? w * 0.37 : w * 0.29,h*.4), line, since, w * (speaker + (wick ? 0.08 : -0.08)), h * 0.98 - height * 0.45);
      }

      // The studio audience, in the dark at the front.
      for (let i = 0; i < (tall ? 7 : 12); i++) {
        const n = tall ? 7 : 12;
        const hx = ((i + 0.3 + rand(i) * 0.4) / n) * w;
        const hr = h * (0.045 + rand(i + 9) * 0.015);
        const hy = h + hr * 0.3 + Math.sin(t * 0.5 + i * 1.7) * 0.8;
        ctx.fillStyle = "#070506";
        ctx.beginPath();
        ctx.ellipse(hx, hy + hr * 1.1, hr * 1.7, hr, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(hx + Math.sin(t * 0.3 + i) * 1.2, hy - hr * 0.1, hr * 0.78, hr * 0.95, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return true;
    },
  };
}

export const LEADER = { leadIn: 250, beat: 420, counts: 3, bumper: 1400 };

/** Grey film leader counting down, then the show's colour bumper. */
export function leaderScene(startedAt: number): Scene {
  return {
    id: `leader-${startedAt}`,
    draw(ctx, w, h, now) {
      const ms = now - startedAt;
      const t = ms / 1000;
      const countdown = LEADER.leadIn + LEADER.beat * LEADER.counts;
      if (ms < countdown) {
        // Leader: grey stock, a frame line, a sweeping hand, scratches and dust.
        const jitter = (rand(Math.floor(t * 24)) - 0.5) * 2;
        ctx.fillStyle = "#8c8a84";
        ctx.fillRect(0, 0, w, h);
        ctx.save();
        ctx.translate(0, jitter);
        const cx = w / 2;
        const cy = h / 2;
        const R = Math.min(w, h) * 0.36;
        ctx.strokeStyle = "#f2efe6";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, R * 0.82, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "rgba(20,18,14,0.6)";
        ctx.beginPath();
        ctx.moveTo(0, cy);
        ctx.lineTo(w, cy);
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, h);
        ctx.stroke();
        const beat = Math.floor((ms - LEADER.leadIn) / LEADER.beat);
        if (ms >= LEADER.leadIn) {
          const p = ((ms - LEADER.leadIn) % LEADER.beat) / LEADER.beat;
          ctx.fillStyle = "rgba(30,28,24,0.45)";
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, R * 0.82, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#17150f";
          ctx.font = `700 ${Math.round(R * 1.1)}px ${SANS}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(LEADER.counts - beat), cx, cy + R * 0.06);
        }
        ctx.restore();
        // Dust and a scratch on the print.
        for (let i = 0; i < 6; i++) {
          const seed = Math.floor(t * 24) * 7 + i;
          ctx.fillStyle = rand(seed) > 0.5 ? "rgba(255,255,255,0.6)" : "rgba(0,0,0,0.55)";
          ctx.fillRect(rand(seed + 1) * w, rand(seed + 2) * h, 1 + rand(seed + 3) * 2, 1 + rand(seed + 4) * 3);
        }
        ctx.fillStyle = "rgba(255,255,255,0.35)";
        ctx.fillRect(w * (0.3 + rand(Math.floor(t * 3)) * 0.4), 0, 1, h);
        return true;
      }
      // The bumper: seven bands of colour open from the middle, and the show's card lands.
      const b = (ms - countdown) / 1000;
      ctx.fillStyle = "#14100c";
      ctx.fillRect(0, 0, w, h);
      const colors = ["#e8361f", "#f26a1b", "#f5b301", "#6f9a12", "#00a39b", "#1f4fbf", "#a5249b"];
      const R = Math.hypot(w, h) * 0.6;
      colors.forEach((color, i) => {
        const open = easeOut((b - i * 0.06) / 0.9);
        if (open <= 0) return;
        ctx.beginPath();
        ctx.arc(w / 2, h * 1.05, R * (1 - i * 0.11) * open, Math.PI, 0);
        ctx.fillStyle = color;
        ctx.fill();
      });
      const card = settle((b - 0.6) / 0.7);
      if (card > 0) {
        ctx.save();
        ctx.translate(w / 2, h * 0.42);
        const scale = card * Math.min(1, (w / h) * 1.15);
        ctx.scale(scale, scale);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#fff4dc";
        ctx.font = `italic 700 ${Math.round(h * 0.06)}px ${SHOW}`;
        ctx.fillText("Brought to you", 0, -h * 0.13);
        ctx.font = `900 ${Math.round(h * 0.12)}px ${SHOW}`;
        ctx.fillStyle = "#17100a";
        ctx.fillText("in full color", 3, 3);
        ctx.fillStyle = "#fff4dc";
        ctx.fillText("in full color", 0, 0);
        ctx.font = `800 ${Math.round(h * 0.045)}px ${SANS}`;
        ctx.fillText(episodeTitle.toUpperCase(), 0, h * 0.12);
        ctx.restore();
      }
      return true;
    },
  };
}

/**
 * The station break, hosted: Pimm, out on Mars at dusk, sends us to the commercials;
 * and welcomes us back from above the colony, the camera flying in over the map.
 */
export function slateScene(which: "in" | "out", startedAt: number): Scene {
  return {
    id: `slate-${which}-${startedAt}`,
    draw(ctx, w, h, now) {
      const t = (now - startedAt) / 1000;
      const tall = h > w;
      const mars = art(which === "in" ? "mars-wide.jpg" : "world.jpg");
      if (mars && which === "in") cover(ctx, mars, 0, 0, w, h, 0.3 + t * 0.02, 0.55, 1.2 - t * 0.02);
      else if (mars) cover(ctx, mars, 0, 0, w, h, 0.62 - t * 0.015, 0.5, 1.9 - easeOut(t / 2) * 0.4);
      else sunburst(ctx, w, h, w / 2, h / 2, "#c9501a", "#e9a92a", t * 0.06, 36);
      ctx.fillStyle = "rgba(30,10,20,0.25)";
      ctx.fillRect(0, 0, w, h);

      // The show's card, lit, on the left.
      const rise = easeOut(t / 0.8);
      const cw = w * (tall ? 0.86 : 0.52);
      const ch = cw * 0.5;
      const x = tall ? (w - cw) / 2 : w * 0.06;
      const y = (tall ? h * 0.12 : (h - ch) / 2 - h * 0.06) + (1 - rise) * 12;
      ctx.globalAlpha = rise;
      rr(ctx, x, y, cw, ch, 10);
      ctx.fillStyle = "rgba(42,12,30,0.92)";
      ctx.fill();
      bulbFrame(ctx, x - 6, y - 6, cw + 12, ch + 12, 14, 2.2, (i) => ((i + Math.floor(t * 5)) % 3 ? 1 : 0.3));
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#f5b301";
      ctx.font = `italic 900 ${Math.round(ch * 0.15)}px ${SHOW}`;
      ctx.fillText("Pimm’s Quiz", x + cw / 2, y + ch * 0.18);
      const line = which === "in" ? "We’ll be right back" : "And now, back to the show!";
      const { size, lines } = fitLines(ctx, line, (s) => `900 ${s}px ${SHOW}`, cw * 0.86, 2, Math.round(ch * 0.26), 12);
      ctx.font = `900 ${size}px ${SHOW}`;
      lines.forEach((l, i) => {
        const ly = y + ch * 0.55 + (i - (lines.length - 1) / 2) * size * 1.02;
        ctx.fillStyle = "#e0206e";
        ctx.fillText(l, x + cw / 2 + 2, ly + 2);
        ctx.fillStyle = "#fff6dd";
        ctx.fillText(l, x + cw / 2, ly);
      });
      if (which === "in") {
        ctx.fillStyle = `rgba(255,246,221,${0.85 * easeOut((t - 0.6) / 0.6)})`;
        ctx.font = `800 ${Math.round(ch * 0.075)}px ${SANS}`;
        ctx.fillText("A F T E R   T H E S E   M E S S A G E S", x + cw / 2, y + ch * 0.86);
      }
      ctx.globalAlpha = 1;

      // Pimm, hosting from the surface.
      const pimmX = tall ? w * 0.7 : w * 0.8;
      const pimmH = tall ? h * 0.34 : h * 0.62;
      drawPimm(ctx, pimmX, h * 0.98, pimmH, "wave", t, t, false);
      bubble(ctx, pimmX - pimmH * 0.2, h * 0.98 - pimmH * 1.1, tall ? w * 0.5 : w * 0.28, which === "in" ? "Don’t go anywhere!" : "And we’re back!", t - 0.3, pimmX - pimmH * 0.05, h * 0.98 - pimmH * 0.88);
      return true;
    },
  };
}

export const FINALE = { drumroll: 500, count: 1000 };

/** The final score, on a bulb sign, and the network's verdict. */
export function finaleScene(score: number, correct: number, total: number, rating: Rating, startedAt: number): Scene {
  return {
    id: `finale-${startedAt}`,
    draw(ctx, w, h, now) {
      const ms = prefersReducedMotion() ? 4000 : now - startedAt;
      const t = ms / 1000;
      sunburst(ctx, w, h, w / 2, h * 0.42, "#8a1f06", "#e8641f", t * 0.04, 32);
      const counting = clamp((ms - FINALE.drumroll) / FINALE.count);
      const shown = Math.round(score * easeInOut(counting));
      const verdictIn = ms > FINALE.drumroll + FINALE.count;
      const bw = w * (h > w ? 0.86 : 0.66);
      const bh = Math.min(bw * 0.42, h * 0.34);
      const bx = (w - bw) / 2;
      const by = h * 0.14;
      rr(ctx, bx, by, bw, bh, 10);
      ctx.fillStyle = "#1c0804";
      ctx.fill();
      bulbFrame(ctx, bx - 6, by - 6, bw + 12, bh + 12, 13, 2.2, (i) => (verdictIn ? ((i + Math.floor(t * 6)) % 2 ? 1 : 0.4) : (i + Math.floor(t * 12)) % 3 ? 0.9 : 0.2));
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(255,235,210,0.75)";
      ctx.font = `800 ${Math.round(bh * 0.1)}px ${SANS}`;
      ctx.fillText("F I N A L   S C O R E", w / 2, by + bh * 0.17);
      ctx.font = `900 ${Math.round(bh * 0.5)}px ${SHOW}`;
      const digits = shown.toLocaleString("en-US");
      light(ctx, w / 2, by + bh * 0.55, bw * 0.5, "#ffb347", 0.35);
      ctx.fillStyle = "#fff4dc";
      ctx.fillText(digits, w / 2, by + bh * 0.56);
      ctx.fillStyle = "rgba(255,235,210,0.7)";
      ctx.font = `700 ${Math.round(bh * 0.09)}px ${SANS}`;
      ctx.fillText(`${correct} of ${total} right`, w / 2, by + bh * 0.87);
      if (verdictIn) {
        const land = settle((ms - FINALE.drumroll - FINALE.count) / 600);
        ctx.save();
        ctx.translate(w / 2, by + bh + h * 0.15);
        ctx.scale(land, land);
        const { size, lines } = fitLines(ctx, rating.headline, (s) => `italic 900 ${s}px ${SHOW}`, w * 0.82, 2, Math.round(h * 0.085), 12);
        ctx.font = `italic 900 ${size}px ${SHOW}`;
        lines.forEach((line, i) => {
          const ly = (i - (lines.length - 1) / 2) * size * 1.05;
          ctx.fillStyle = "#17100a";
          ctx.fillText(line, 2, ly + 2);
          ctx.fillStyle = "#fff6dd";
          ctx.fillText(line, 0, ly);
        });
        ctx.restore();
        ctx.globalAlpha = easeOut((ms - FINALE.drumroll - FINALE.count - 500) / 600);
        ctx.fillStyle = "rgba(255,246,221,0.9)";
        const note = fitLines(ctx, rating.note, (s) => `italic 600 ${s}px ${SHOW}`, w * 0.78, 2, Math.round(h * 0.045), 9);
        ctx.font = `italic 600 ${note.size}px ${SHOW}`;
        note.lines.forEach((line, i) => ctx.fillText(line, w / 2, by + bh + h * 0.3 + i * note.size * 1.15));
        ctx.globalAlpha = 1;
      }
      return true;
    },
  };
}
