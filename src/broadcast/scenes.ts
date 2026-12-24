import { portfolio } from "../content/portfolio";
import { openingSponsor } from "../content/sponsor";
import { episodeTitle } from "../game/episode";
import { prefersReducedMotion } from "../tv/reducedMotion";
import type { Rating } from "../game/scoring";
import { blend, bulb, bulbFrame, cached, clamp, type Ctx, easeInOut, easeOut, fit, fitLines, light, rand, rgba, rr, SANS, type Scene, settle, SHOW } from "./paint";
import { art, type ArtName, cover } from "./art";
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
      const bh = h * 0.15;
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
      const height = Math.min(w * 0.41, h * 0.41);
      const beat = cycle < 3.5 ? 0 : cycle < 6.3 ? 1 : 2;
      const since = cycle - [0.75, 3.5, 6.3][beat]!;
      const wick = beat === 1;
      const speaker = wick ? inset : 1 - inset;
      const line = ["Ready, Wick?", "Is this paid?", "In toast."][beat]!;
      drawContestant(ctx, "wick.png", w * inset, h * 0.98, height * 0.93, wick ? "watch" : beat === 2 ? "lose" : "idle", since, t, 1);
      drawPimm(ctx, w * (1 - inset), h * 0.98, height, beat === 2 ? "cheer" : "wave", Math.max(0, since), t, false, !wick && since > 0 && since < 1);
      if (since > 0 && cycle < 9) {
        bubble(ctx, w / 2, h * 0.74, tall ? w * 0.37 : w * 0.29, line, since, w * (speaker + (wick ? 0.08 : -0.08)), h * 0.98 - height * 0.45);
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

export const LEADER = { leadIn: 250, beat: 420, counts: 3, bumper: 2200 };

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
      const ms = now - startedAt;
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

type Credit = { role: string; who: string; portrait?: ArtName; note?: string };

/** The roll. The cast first, with their portraits, then the crew, then the small print. */
const ROLL: Credit[] = [
  { role: "Starring", who: "You", portrait: "you.png", note: "the new boss" },
  { role: "Your host", who: "Pimm", portrait: "pim-idle.png" },
  { role: "And your rival", who: "Wick", portrait: "wick.png" },
  { role: "Written, designed & built by", who: portfolio.name },
  { role: "Broadcast live from", who: "Mars" },
  { role: "Picture", who: "A 1968 colour signal, in WebGL" },
  { role: "Soundtrack", who: "Break Room  ·  Code Room" },
  { role: "Pimm, Wick, the rover & the toaster appear courtesy of", who: openingSponsor.name.join(" ") },
];

/** How far each part of the roll sits below the one before it, in units of the type size. */
const CAST_ROW = 4.6;
const ROW = 3.1;
const SPONSOR_ROW = 5.4;
const GAG_ROW = 3.4;
const ROLL_SECONDS = 16;

/** The night sky over the colony, painted once: the credits roll over it. */
function creditsSky(ctx: Ctx, w: number, h: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#07061a");
  sky.addColorStop(0.55, "#1e1438");
  sky.addColorStop(0.8, "#5a3050");
  sky.addColorStop(0.9, "#a0606a");
  sky.addColorStop(1, "#2a1014");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = `rgba(255,248,236,${0.25 + rand(i + 500) * 0.7})`;
    const size = rand(i + 700) > 0.9 ? 1.6 : 1;
    ctx.fillRect(rand(i + 300) * w, rand(i + 400) * h * 0.8, size, size);
  }
  // Earth, a pale blue dot.
  light(ctx, w * 0.86, h * 0.16, 10, "#8ac0ff", 0.6);
  ctx.fillStyle = "#cfe6ff";
  ctx.beginPath();
  ctx.arc(w * 0.86, h * 0.16, 1.8, 0, Math.PI * 2);
  ctx.fill();
  const ridges: [number, string][] = [
    [0.86, "#5a2a3a"],
    [0.92, "#2a1218"],
  ];
  ridges.forEach(([at, color], k) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let i = 0; i <= 12; i++) ctx.lineTo((i / 12) * w, h * (at - rand(i + k * 31 + 900) * 0.05));
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  });
  // The colony's lights along the ridge.
  for (let i = 0; i < 5; i++) light(ctx, w * (0.12 + i * 0.05), h * 0.9, 6, "#ffd9a0", 0.5);
  light(ctx, w * 0.78, h * 0.89, 26, "#8aff9a", 0.35);
}

/** A line of the roll: the role small and spaced, the name big. */
function creditLine(ctx: Ctx, w: number, y: number, size: number, credit: Credit) {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const roleSize = fit(ctx, credit.role.toUpperCase().split("").join(" "), (s) => `800 ${s}px ${SANS}`, w * 0.86, Math.round(size * 0.46), 7);
  ctx.font = `800 ${roleSize}px ${SANS}`;
  ctx.fillStyle = "rgba(255,210,170,0.75)";
  ctx.fillText(credit.role.toUpperCase().split("").join(" "), w / 2, y - size * 0.55);
  const whoSize = fit(ctx, credit.who, (s) => `900 ${s}px ${SHOW}`, w * 0.86, size, 10);
  ctx.font = `900 ${whoSize}px ${SHOW}`;
  ctx.fillStyle = "#fff6dd";
  ctx.fillText(credit.who, w / 2, y + size * 0.35);
  if (credit.note) {
    ctx.font = `italic 600 ${Math.round(size * 0.5)}px ${SHOW}`;
    ctx.fillStyle = "rgba(255,220,190,0.8)";
    ctx.fillText(credit.note, w / 2, y + size * 1.1);
  }
}

/**
 * The end credits, rolling over the Martian night: the cast with their portraits,
 * the crew, a word from the sponsor, the small print, and then your card, in lights,
 * with Pimm waving goodnight.
 */
export function creditsScene(startedAt: number): Scene {
  const still = prefersReducedMotion();
  return {
    id: `credits-${startedAt}`,
    draw(ctx, w, h, now) {
      const t = (now - startedAt) / 1000;
      const tall = h > w;
      ctx.drawImage(cached(`credits-sky-${w}x${h}`, w, h, (c) => creditsSky(c, w, h)), 0, 0);
      // Phobos, crossing the sky while the credits roll.
      const orbit = (t / 40) % 1;
      const px = w * (0.1 + orbit * 0.8);
      const py = h * (0.34 - Math.sin(orbit * Math.PI) * 0.2);
      const moon = ctx.createRadialGradient(px - 3, py + 2, 0, px, py, 9);
      moon.addColorStop(0, "#ded2c4");
      moon.addColorStop(1, "#4a4048");
      ctx.fillStyle = moon;
      ctx.beginPath();
      ctx.ellipse(px, py, 8, 6, 0.5, 0, Math.PI * 2);
      ctx.fill();

      const size = Math.round(Math.min(h * 0.058, w * 0.066));
      // Where everything sits on the roll, from its top.
      const logoAt = 0;
      let y = size * 3.4;
      const rows = ROLL.map((credit) => {
        const at = y;
        y += (credit.portrait ? CAST_ROW : ROW) * size;
        return at;
      });
      const sponsorAt = y + size * 0.6;
      y += SPONSOR_ROW * size;
      const gagAt = y;
      y += GAG_ROW * size;
      // The whole roll passes in about sixteen seconds, then your card.
      const rollLength = y + h;
      const speed = rollLength / ROLL_SECONDS;
      const offset = still ? rollLength : Math.min(t * speed, rollLength);

      ctx.save();
      ctx.translate(0, h - offset);
      neonLogo(ctx, w / 2, logoAt + size * 0.8, Math.round(size * 1.9), 99, t);
      ROLL.forEach((credit, i) => {
        const ry = rows[i] ?? 0;
        if (ry + h - offset < -size * 4 || ry + h - offset > h + size * 4) return;
        if (credit.portrait) {
          // The cast, each with their picture beside their name.
          const image = art(credit.portrait);
          if (image) {
            const ph = size * 3.2;
            const pw = ph * (image.naturalWidth / image.naturalHeight);
            const side = i % 2 ? 1 : -1;
            const x = w / 2 + side * Math.min(w * 0.3, size * 5.2);
            const bob = Math.sin(t * 2 + i) * size * 0.06;
            light(ctx, x, ry + size * 0.2, ph * 0.5, "#ffcf9a", 0.18);
            ctx.drawImage(image, x - pw / 2, ry - ph * 0.55 + bob, pw, ph);
          }
        }
        creditLine(ctx, w, ry, size, credit);
      });

      // A word from our sponsor: the game, in its own orange.
      const cw = Math.min(w * 0.8, size * 15);
      const ch = size * 3.8;
      const cx = (w - cw) / 2;
      const cy = sponsorAt - size * 0.6;
      rr(ctx, cx, cy, cw, ch, size * 0.6);
      ctx.fillStyle = "rgba(30,12,20,0.82)";
      ctx.fill();
      ctx.strokeStyle = "#f26a1b";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(255,210,170,0.8)";
      ctx.font = `800 ${Math.round(size * 0.42)}px ${SANS}`;
      ctx.fillText("B R O U G H T   T O   Y O U   B Y", w / 2, cy + ch * 0.18);
      const brand = fit(ctx, openingSponsor.name.join(" "), (s) => `900 ${s}px ${SANS}`, cw * 0.86, size, 10);
      ctx.font = `900 ${brand}px ${SANS}`;
      ctx.fillStyle = "#fffaf2";
      ctx.fillText(openingSponsor.name.join(" "), w / 2, cy + ch * 0.45);
      const pill = Math.round(size * 0.46);
      ctx.font = `900 ${pill}px ${SANS}`;
      const label = openingSponsor.url ? "BETA OPEN NOW · LINK BELOW" : "BETA OPEN NOW · COME AND PLAY";
      const pw2 = ctx.measureText(label).width + pill * 2;
      rr(ctx, w / 2 - pw2 / 2, cy + ch * 0.62, pw2, pill * 2, pill);
      ctx.fillStyle = "#f26a1b";
      ctx.fill();
      ctx.fillStyle = "#fffaf2";
      ctx.fillText(label, w / 2, cy + ch * 0.62 + pill);

      // The small print.
      ctx.font = `italic 600 ${Math.round(size * 0.52)}px ${SHOW}`;
      ctx.fillStyle = "rgba(255,230,205,0.7)";
      ctx.fillText("No toast was harmed in the making of this programme.", w / 2, gagAt, w * 0.9);
      ctx.font = `800 ${Math.round(size * 0.36)}px ${SANS}`;
      ctx.fillStyle = "rgba(255,210,170,0.5)";
      ctx.fillText("K M R S   ·   C H A N N E L   4   ·   M A R S", w / 2, gagAt + size * 1.1);
      ctx.restore();

      // The final card: your name, in lights, and Pimm waving goodnight.
      const arrive = still ? 1 : easeOut((offset - rollLength + h * 0.15) / (h * 0.15));
      if (arrive > 0) {
        ctx.globalAlpha = arrive;
        const fw = w * (tall ? 0.86 : 0.62);
        const fh = h * 0.42;
        const fx = tall ? (w - fw) / 2 : w * 0.08;
        const fy = (h - fh) / 2 - h * 0.06;
        rr(ctx, fx, fy, fw, fh, 10);
        ctx.fillStyle = "rgba(27,13,18,0.94)";
        ctx.fill();
        bulbFrame(ctx, fx - 6, fy - 6, fw + 12, fh + 12, 14, 2.2, (i) => ((i + Math.floor(t * 2.5)) % 3 ? 0.95 : 0.3));
        ctx.textAlign = "center";
        ctx.fillStyle = "#fff6dd";
        const nameSize = fit(ctx, portfolio.name, (s) => `900 ${s}px ${SHOW}`, fw * 0.86, Math.round(fh * 0.24), 12);
        ctx.font = `900 ${nameSize}px ${SHOW}`;
        ctx.fillText(portfolio.name, fx + fw / 2, fy + fh * 0.28);
        ctx.fillStyle = "#f5b301";
        ctx.font = `800 ${Math.round(fh * 0.075)}px ${SANS}`;
        ctx.fillText(portfolio.role.toUpperCase().split("").join(" "), fx + fw / 2, fy + fh * 0.48);
        const pitch = fitLines(ctx, portfolio.pitch, (s) => `italic 600 ${s}px ${SHOW}`, fw * 0.82, 3, Math.round(fh * 0.075), 8);
        ctx.font = `italic 600 ${pitch.size}px ${SHOW}`;
        ctx.fillStyle = "rgba(255,246,221,0.85)";
        pitch.lines.forEach((line, i) => ctx.fillText(line, fx + fw / 2, fy + fh * 0.66 + i * pitch.size * 1.2));
        ctx.globalAlpha = 1;
        const since = still ? 2 : Math.max(0, t - ROLL_SECONDS);
        if (arrive >= 1 || still) {
          const pimmH = h * (tall ? 0.26 : 0.46);
          const pimmX = tall ? w * 0.78 : w * 0.84;
          const rise = still ? 1 : settle(since / 0.7);
          const floor = h * 1.02 + (1 - rise) * pimmH;
          drawPimm(ctx, pimmX, floor, pimmH, "wave", since, t, false, since > 0.8 && since < 1.8, [-0.5, 0]);
          if (since > 0.8) bubble(ctx, pimmX - pimmH * 0.1, floor - pimmH * 1.12, tall ? w * 0.4 : w * 0.24, "Thanks for watching!", since - 0.8, pimmX - pimmH * 0.08, floor - pimmH * 0.9);
        }
      }
      return true;
    },
  };
}

/** Colour bars, with the station's plate: off the air. */
export function barsScene(): Scene {
  return {
    id: "bars",
    draw(ctx, w, h) {
      const bars = ["#c0c0c0", "#c0c000", "#00c0c0", "#00c000", "#c000c0", "#c00000", "#0000c0"];
      bars.forEach((color, i) => {
        ctx.fillStyle = color;
        ctx.fillRect((i * w) / 7, 0, w / 7 + 1, h * 0.68);
      });
      ["#0000c0", "#131313", "#c000c0", "#131313", "#00c0c0", "#131313", "#c0c0c0"].forEach((color, i) => {
        ctx.fillStyle = color;
        ctx.fillRect((i * w) / 7, h * 0.68, w / 7 + 1, h * 0.08);
      });
      ctx.fillStyle = "#101010";
      ctx.fillRect(0, h * 0.76, w, h);
      rr(ctx, w * 0.3, h * 0.82, w * 0.4, h * 0.12, 5);
      ctx.fillStyle = "#eeeeee";
      ctx.fill();
      ctx.fillStyle = "#111";
      ctx.font = `900 ${Math.round(h * 0.06)}px ${SANS}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("K M R S", w / 2, h * 0.88);
      return false;
    },
  };
}

/** Nothing on this channel at all: black, which the receiver fills with snow. */
export function blankScene(id = "blank"): Scene {
  return {
    id,
    draw(ctx, w, h) {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, w, h);
      return false;
    },
  };
}

void bulb;
void rgba;
