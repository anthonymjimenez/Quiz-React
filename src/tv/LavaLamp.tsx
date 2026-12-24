import { memo, useEffect, useRef, useState } from "react";
import { sfx } from "../audio/sfx";
import { portfolio } from "../content/portfolio";
import { loadMaterials } from "./materials";
import { prefersReducedMotion } from "./reducedMotion";

/**
 * A lava lamp, simulated. Wax blobs are warmed by the bulb in the base, rise as
 * they get lighter, cool at the top and sink again. They're drawn as a metaball
 * field, so they bulge toward each other, merge and pinch apart, and the wax
 * lights the liquid around it. Hover to turn up the heat; the show can too.
 */

/** The bottle, in the SVG's own units: narrow at the neck, wide at the base. */
const BOTTLE = { top: 72, bottom: 254, neck: 14, base: 38, centre: 60, left: 22, width: 76 };

type Kick = "right" | "wrong" | "hover" | "calm";
const listeners = new Set<(kick: Kick) => void>();
/** The show reaching across the room: a right answer heats the lamp up, a wrong one lets it sag. */
export const lavaLamp = { kick: (kick: Kick) => listeners.forEach((listener) => listener(kick)) };

interface Blob {
  /** Where across the bottle this blob likes to be, from -1 (left) to 1 (right). */
  lane: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  heat: number;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function makeBlobs(): Blob[] {
  const sizes = [13, 11, 10, 9, 8, 7, 6.5, 5.5];
  return sizes.map((r, i) => ({
    lane: ((i * 0.618) % 1) * 1.6 - 0.8,
    x: BOTTLE.centre + (Math.random() - 0.5) * 16,
    y: BOTTLE.bottom - 20 - ((i * 47) % 150),
    vx: 0,
    vy: 0,
    r,
    heat: (i * 0.37) % 1,
  }));
}

/** Half the width of the bottle at a given height. */
const halfWidth = (y: number) => mix(BOTTLE.neck, BOTTLE.base, (y - BOTTLE.top) / (BOTTLE.bottom - BOTTLE.top));

function useLava(canvasRef: React.RefObject<HTMLCanvasElement | null>, glowRef: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { alpha: true });
    if (!canvas || !ctx) return;

    // A low-resolution field, smoothed when it's scaled up: wax has no hard pixels.
    // Drawn at the screen's own resolution, so the wax edges stay crisp.
    const scale = Math.min(2.2, 1.1 * (window.devicePixelRatio || 1) + 0.4);
    const w = Math.round(BOTTLE.width * scale);
    const h = Math.round((BOTTLE.bottom - BOTTLE.top) * scale);
    canvas.width = w;
    canvas.height = h;
    const image = ctx.createImageData(w, h);
    const field = new Float32Array(w * h);
    const blobs = makeBlobs();
    let warmth = 1; // The bulb's output: up on a right answer or a hover, down on a wrong one.
    let target = 1;
    let surge = 0;

    const onKick = (kick: Kick) => {
      if (kick === "right") {
        surge = 1;
        blobs.forEach((blob) => {
          blob.heat = Math.min(1.4, blob.heat + 0.45);
          blob.vy -= 9 + Math.random() * 8;
        });
      }
      if (kick === "wrong") {
        surge = -1;
        blobs.forEach((blob) => {
          blob.heat *= 0.5;
          blob.vy += 5;
        });
      }
      target = kick === "hover" ? 2.6 : 1;
    };
    listeners.add(onKick);

    const step = (dt: number) => {
      warmth += (target - warmth) * Math.min(1, dt * 1.5);
      surge *= Math.pow(0.25, dt);
      for (const blob of blobs) {
        // Heated at the bottom, cooled at the top.
        const depth = (blob.y - BOTTLE.top) / (BOTTLE.bottom - BOTTLE.top);
        // Small blobs warm and cool faster than big ones, which keeps them out of step.
        const size = 10 / blob.r;
        if (depth > 0.82) blob.heat += dt * 0.16 * warmth * size;
        if (depth < 0.3) blob.heat -= dt * 0.15 * size;
        blob.heat -= dt * 0.025;
        blob.heat = Math.max(0, Math.min(1.4, blob.heat));
        // Warm wax is lighter than the liquid; cool wax is heavier.
        blob.vy += (0.5 - blob.heat) * 26 * dt;
        blob.vy *= Math.pow(0.3, dt);
        // A slow sway, and a pull toward its own lane.
        const home = BOTTLE.centre + blob.lane * (halfWidth(blob.y) - blob.r * 0.8) * 0.7;
        blob.vx += (Math.sin(blob.y * 0.05 + blob.r) * 3 + (home - blob.x) * 0.6) * dt;
        blob.vx *= Math.pow(0.4, dt);
        blob.x += blob.vx * dt;
        blob.y += blob.vy * dt;
        const floor = BOTTLE.bottom - 8 - blob.r * 0.4;
        const ceiling = BOTTLE.top + blob.r * 0.6;
        if (blob.y > floor) {
          blob.y = floor;
          blob.vy = Math.min(0, blob.vy);
        }
        if (blob.y < ceiling) {
          blob.y = ceiling;
          blob.vy = Math.max(0, blob.vy);
        }
        // Blobs jostle: close ones nudge each other sideways, so they meet and part rather than stack.
        for (const other of blobs) {
          if (other === blob) continue;
          const dx = blob.x - other.x;
          const dy = blob.y - other.y;
          const near = (blob.r + other.r) * 1.1;
          const d2 = dx * dx + dy * dy;
          if (d2 < near * near && d2 > 0.01) blob.vx += (dx / Math.sqrt(d2)) * 14 * dt;
        }
        const room = halfWidth(blob.y) - blob.r * 0.6;
        blob.x = Math.max(BOTTLE.centre - room, Math.min(BOTTLE.centre + room, blob.x));
      }
    };

    const draw = () => {
      const inv = 1 / scale;
      // The field: every blob, stretched along its motion, plus the pool at the bottom and the cap at the top.
      for (let py = 0; py < h; py++) {
        const y = BOTTLE.top + (py + 0.5) * inv;
        for (let px = 0; px < w; px++) {
          const x = BOTTLE.left + (px + 0.5) * inv;
          let f = 0;
          for (const blob of blobs) {
            const stretch = 1 + Math.min(0.6, Math.abs(blob.vy) * 0.03);
            const dx = (x - blob.x) * stretch;
            const dy = (y - blob.y) / stretch;
            f += (blob.r * blob.r) / (dx * dx + dy * dy + 1);
          }
          const pool = BOTTLE.bottom - 2 - y;
          f += 60 / (pool * pool + 40);
          const cap = y - BOTTLE.top + 1;
          f += 14 / (cap * cap + 30);
          field[py * w + px] = f;
        }
      }

      const data = image.data;
      const glow = Math.max(0.4, Math.min(1.6, 0.85 + (warmth - 1) * 0.25 + surge * 0.45));
      for (let py = 0; py < h; py++) {
        const y = BOTTLE.top + (py + 0.5) * inv;
        const depth = py / h;
        const edge = halfWidth(y) * scale;
        const mid = (BOTTLE.centre - BOTTLE.left) * scale;
        for (let px = 0; px < w; px++) {
          const i = py * w + px;
          const off = Math.abs(px + 0.5 - mid);
          const glass = smooth(edge + 0.5, edge - 0.8, off);
          const o = i * 4;
          if (glass <= 0) {
            data[o + 3] = 0;
            continue;
          }
          const f = field[i] ?? 0;
          // The liquid: dark plum at the top, glowing red where the bulb shines up through it.
          const bulb = Math.pow(depth, 2.2);
          let r = mix(70, 235, bulb);
          let g = mix(8, 60, bulb);
          let b = mix(52, 38, bulb);
          // Light from nearby wax, scattered through the liquid.
          const halo = smooth(0.3, 1, f) * 0.55;
          r += 120 * halo * glow;
          g += 40 * halo * glow;
          b += 10 * halo;
          // The wax itself: deep orange at its rim, blazing yellow at its heart, lit from below.
          const wax = smooth(0.97, 1.04, f);
          if (wax > 0) {
            // Wax is one colour through and through: hotter and yellower near the bulb,
            // a little brighter where it's thick, and darker at the rim where it turns away.
            const thick = smooth(1, 8, f) * 0.08;
            const turn = smooth(1.35, 0.98, f) * 0.22;
            // Lit from the bulb below: a blob's underside glows, its crown is deeper.
            const above = field[i - w * 3] ?? f;
            const below = field[i + w * 3] ?? f;
            // Only near the surface: inside, merged blobs' fields swirl and would mottle the wax.
            const surface = smooth(2.2, 1.05, f);
            const underside = Math.max(-1, Math.min(1, (above - below) * 0.5)) * surface;
            // Where the wax is thin, at its very edge, light shines through it.
            const translucent = smooth(1.12, 0.99, f) * 0.35;
            const left = field[i - 2] ?? f;
            const right = field[i + 2] ?? f;
            // The window's light catches the left rim of each blob.
            const shine = Math.max(0, Math.min(1, (left - right) * 0.5)) * smooth(1.6, 1.05, f);
            const heat = Math.max(0, Math.min(1, bulb * 0.7 + thick + underside * 0.35 + translucent));
            const light = (0.82 + 0.18 * glow) * (1 - turn) * (0.88 + underside * 0.12);
            const wr = 255 * Math.min(1, light * 1.05);
            const wg = mix(70, 196, heat) * light;
            const wb = mix(14, 70, heat * heat) * light;
            r = mix(r, wr + 60 * shine, wax);
            g = mix(g, wg + 70 * shine, wax);
            b = mix(b, wb + 60 * shine, wax);
          }
          // Curved glass: darker at the sides, with a bright line where the thick glass turns.
          const across = off / Math.max(1, edge);
          const rimLight = smooth(0.86, 0.95, across) * smooth(1, 0.95, across) * 0.5;
          r += 120 * rimLight;
          g += 90 * rimLight;
          b += 110 * rimLight;
          const shade = 1 - 0.45 * Math.pow(across, 3);
          data[o] = r * shade;
          data[o + 1] = g * shade;
          data[o + 2] = b * shade;
          data[o + 3] = 255 * glass;
        }
      }
      ctx.putImageData(image, 0, 0);
      glowRef.current?.style.setProperty("--lava-glow", glow.toFixed(2));
    };

    // Settle the wax into a believable arrangement before anyone sees it.
    for (let i = 0; i < 240; i++) step(1 / 15);
    draw();

    const still = prefersReducedMotion();
    let frame = 0;
    let last = performance.now();
    let shown = 0;
    let cost = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (document.hidden) return;
      // Switched off with the room lights: the wax rests, and nothing is drawn at all.
      if (document.documentElement.dataset.lights === "off") return;
      step(dt);
      // Thirty frames a second is plenty for wax. It's a prop, so it never takes more than
      // about a sixth of the time: if drawing is slow, it draws less often.
      const quality = document.documentElement.dataset.quality;
      const every = Math.max(quality === "minimal" ? 250 : quality === "low" ? 66 : 33, cost * 6);
      if (now - shown < every) return;
      shown = now;
      const before = performance.now();
      draw();
      cost = cost * 0.8 + (performance.now() - before) * 0.2;
    };
    if (!still) frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      listeners.delete(onKick);
    };
  }, [canvasRef, glowRef]);
}

export const LavaLamp = memo(function LavaLamp() {
  const canvas = useRef<HTMLCanvasElement>(null);
  // The lathe-brushed aluminium of the cap and base, once it's been made.
  const [brushed, setBrushed] = useState<string | null>(null);
  useEffect(() => {
    void loadMaterials().then((materials) => setBrushed(materials.brushed));
  }, []);
  const lamp = useRef<HTMLAnchorElement>(null);
  useLava(canvas, lamp);

  return (
    <a
      ref={lamp}
      className="lava"
      href={portfolio.primaryLink.href}
      target="_blank"
      rel="noreferrer"
      onPointerEnter={() => {
        lavaLamp.kick("hover");
        sfx.bloop();
      }}
      onPointerLeave={() => lavaLamp.kick("calm")}
      onFocus={() => lavaLamp.kick("hover")}
      onBlur={() => lavaLamp.kick("calm")}
    >
      <span className="lava__glow" aria-hidden="true" />
      <span className="lava__note">
        {portfolio.lampNote} <span aria-hidden="true">→</span>
      </span>
      <span className="lava__body" aria-hidden="true">
        <canvas ref={canvas} className="lava__wax" />
        <svg className="lava__lamp" viewBox="0 0 120 360">
          <defs>
            <linearGradient id="lava-metal" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#17140f" />
              <stop offset=".22" stopColor="#6b5e48" />
              <stop offset=".42" stopColor="#d9c59a" />
              <stop offset=".5" stopColor="#f4e6c0" />
              <stop offset=".62" stopColor="#5a4e3b" />
              <stop offset="1" stopColor="#100e0b" />
            </linearGradient>
            <linearGradient id="lava-glass" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#000" stopOpacity=".35" />
              <stop offset=".16" stopColor="#fff" stopOpacity=".3" />
              <stop offset=".22" stopColor="#fff" stopOpacity=".06" />
              <stop offset=".3" stopColor="#fff" stopOpacity="0" />
              <stop offset=".78" stopColor="#fff" stopOpacity="0" />
              <stop offset=".86" stopColor="#fff" stopOpacity=".1" />
              <stop offset="1" stopColor="#000" stopOpacity=".4" />
            </linearGradient>
            <radialGradient id="lava-bulb" cx=".5" cy="0" r=".7">
              <stop offset="0" stopColor="#fff1b8" stopOpacity=".9" />
              <stop offset=".4" stopColor="#ffb347" stopOpacity=".45" />
              <stop offset="1" stopColor="#ff7a1a" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* The glass: a highlight down the left where the window catches it, and the right edge. */}
          <path d="M46 72h28l24 172c1 6-3 10-9 10H31c-6 0-10-4-9-10z" fill="url(#lava-glass)" />
          <path d="M43 90l-12 138" stroke="#fff" strokeOpacity=".35" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M48 84l-3 26" stroke="#fff" strokeOpacity=".5" strokeWidth="1.4" strokeLinecap="round" />

          {/* The cap and the base, in brushed metal. */}
          <clipPath id="lava-cap-shape">
            <path d="M46 72l5-30c1-5 4-8 9-8s8 3 9 8l5 30z" />
          </clipPath>
          <clipPath id="lava-base-shape">
            <path d="M21 252c0-3 3-4 6-4h66c3 0 6 1 6 4l15 88c1 6-3 9-8 9H14c-5 0-9-3-8-9z" />
          </clipPath>
          <linearGradient id="lava-set-light" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" className="lava__set-light" stopOpacity=".55" />
            <stop offset=".35" className="lava__set-light" stopOpacity="0" />
          </linearGradient>
          <path d="M46 72l5-30c1-5 4-8 9-8s8 3 9 8l5 30z" fill="url(#lava-metal)" />
          <path d="M44 70h32v4H44z" fill="#d8c8a4" opacity=".7" />
          <path d="M21 252c0-3 3-4 6-4h66c3 0 6 1 6 4l15 88c1 6-3 9-8 9H14c-5 0-9-3-8-9z" fill="url(#lava-metal)" />
          {brushed && (
            <g className="lava__brushing">
              <image href={brushed} x="0" y="30" width="120" height="46" preserveAspectRatio="none" clipPath="url(#lava-cap-shape)" />
              <image href={brushed} x="0" y="246" width="120" height="106" preserveAspectRatio="none" clipPath="url(#lava-base-shape)" />
            </g>
          )}
          {/* The set's light, caught on the side of the metal that faces it (the lamp is to the set's right). */}
          <path d="M21 252c0-3 3-4 6-4h66c3 0 6 1 6 4l15 88c1 6-3 9-8 9H14c-5 0-9-3-8-9z" fill="url(#lava-set-light)" />
          {/* The base flares at the foot: a bright turned ring. */}
          <path d="M8 332c24 6 80 6 104 0l2 8c-24 7-84 7-108 0z" fill="url(#lava-metal)" opacity=".9" />
          {/* The bulb inside, glowing through the slot at the top of the base. */}
          <ellipse className="lava__bulb" cx="60" cy="252" rx="38" ry="14" fill="url(#lava-bulb)" />
          <path d="M21 250h78v5H21z" fill="#e9d8b0" opacity=".55" />
          <path d="M6 342c20 5 88 5 108 0l1 3c0 4-3 6-8 6H13c-5 0-8-2-8-6z" fill="#000" opacity=".55" />
        </svg>
      </span>
    </a>
  );
});
