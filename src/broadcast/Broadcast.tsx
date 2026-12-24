import { useEffect, useRef } from "react";
import { softwareRendering } from "../tv/quality";
import { prefersReducedMotion } from "../tv/reducedMotion";
import type { Scene } from "./paint";
import { createReceiver, type Receiver, STEADY, type SignalState } from "./tube";

/**
 * The broadcast: the studio camera, the transmitter and the set's receiver.
 * Each frame the current scene is painted into a small camera canvas, at about
 * the real detail of 1968 television, then shown through the receiver (tube.ts).
 * Television ran at thirty frames a second, and so does this; when nothing on
 * the air is moving and the signal is steady, it stops drawing altogether.
 */

const FRAME_MS = 1000 / 30;
/** The camera's long side, in pixels: about what a broadcast actually carried. */
const CAMERA_LONG = 640;
/** Without a graphics card the camera draws a little less, so the picture can keep its pace. */
const CAMERA_LONG_SOFTWARE = 544;

/**
 * How many output pixels per CSS pixel. The broadcast carries about 512 lines of
 * detail, so more than this is wasted. Without a graphics card the browser reads
 * the whole output back every frame, so it's drawn smaller and scaled up smoothly,
 * which is softer, and softer is truer to the picture anyway.
 */
let outputScale: number | null = null;
const scaleFor = () => (outputScale ??= softwareRendering() ? 0 : Math.min(window.devicePixelRatio || 1, 1.75));
/** Without a graphics card, the output is capped near the signal's own width; the browser scales it up smoothly. */
const SOFTWARE_OUTPUT = 600;

type Decay = "flutter" | "wobble" | "fade" | "colour" | "roll";
const DECAY_MS: Record<Decay, number> = { flutter: 2800, wobble: 1900, fade: 2600, colour: 2400, roll: 1500 };

export interface BroadcastProps {
  scene: Scene;
  power: boolean;
  /** A burst of snow while the channel changes. */
  tuning: boolean;
  /** Nothing on this channel. */
  snow: boolean;
  /** A poor signal: a little snow on the picture. */
  weak: boolean;
  /** The Color knob, 0 to 160. */
  color: number;
  /** The Tint knob, in degrees. */
  tint: number;
  /** While true (an answer being judged), the signal holds steady. */
  quiet: boolean;
}

export function Broadcast(props: BroadcastProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(props);
  latest.current = props;
  const wake = useRef<() => void>(() => {});

  useEffect(() => {
    const screen = canvas.current;
    if (!screen) return;
    const receiver: Receiver = createReceiver(screen);
    const camera = document.createElement("canvas");
    const ctx = camera.getContext("2d", { alpha: false });
    if (!ctx) return;
    const still = prefersReducedMotion();

    // The camera's shape follows the tube's: 4:3 on a set, taller on a phone held upright.
    const fit = () => {
      const box = screen.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const scale = scaleFor() || Math.min(1, SOFTWARE_OUTPUT / Math.max(box.width, box.height));
      receiver.resize(Math.round(box.width * scale), Math.round(box.height * scale));
      const aspect = box.width / box.height;
      const long = scaleFor() ? CAMERA_LONG : CAMERA_LONG_SOFTWARE;
      camera.width = aspect >= 1 ? long : Math.round(long * aspect * 1.05);
      camera.height = aspect >= 1 ? Math.round(long / aspect) : Math.round(long * 1.05);
      dirty = 3;
      schedule();
    };

    let frame = 0;
    let last = 0;
    let dirty = 3;
    let sceneId = "";
    let poweredAt = latest.current.power ? -1e9 : 0;
    let wasPowered = latest.current.power;
    let tunedAt = -1e9;
    let wasTuning = false;
    let decay: { kind: Decay; start: number } | null = null;
    let nextDecay = performance.now() + 9000 + Math.random() * 6000;

    const signal = (now: number): { state: SignalState; settled: boolean } => {
      const p = latest.current;
      const t = now / 1000;
      const state: SignalState = { ...STEADY, time: t };
      let settled = true;
      // The tube warms up: dark, a wash of snow, then the picture finds itself.
      const warm = (now - poweredAt) / 1300;
      if (p.power && warm < 1) {
        state.power = Math.min(1, warm * 1.6);
        state.snow = Math.max(0, 0.7 - warm);
        state.brightness = 0.7 + warm * 0.3;
        settled = false;
      }
      if (!p.power) state.power = 0;
      // Changing channel: snow, and the vertical hold slipping before it catches.
      const tune = (now - tunedAt) / 420;
      if (p.tuning || tune < 1) {
        const k = p.tuning ? 1 : 1 - tune;
        state.snow = Math.max(state.snow, 0.85 * k);
        state.roll = 0.08 * k * k;
        settled = false;
      }
      if (p.snow) {
        state.snow = 0.93;
        settled = false;
      } else if (p.weak) {
        state.snow = Math.max(state.snow, 0.12);
        settled = false;
      }
      state.saturation = p.color / 100;
      state.hue = (p.tint * Math.PI) / 180;

      // The slow life of the signal, and now and then an episode of decay.
      if (p.quiet) decay = null;
      if (!still && p.power) {
        state.hue += Math.sin(t * 0.13) * 0.03;
        state.ghost = 0.05 + Math.sin(t * 0.07) * 0.015;
        if (!decay && now > nextDecay && !p.quiet) {
          const kinds: Decay[] = ["flutter", "wobble", "fade", "colour", "flutter", "wobble", "roll"];
          decay = { kind: kinds[Math.floor(Math.random() * kinds.length)] ?? "flutter", start: now };
        }
        if (decay) {
          const k = (now - decay.start) / DECAY_MS[decay.kind];
          const env = Math.sin(Math.min(1, Math.max(0, k)) * Math.PI) ** 1.4;
          if (decay.kind === "flutter") {
            state.ghost += env * (0.22 + 0.16 * Math.sin(t * 2 * Math.PI * (2.2 + k * 1.4)));
            state.brightness += env * 0.025 * Math.sin(t * 2 * Math.PI * 2.2);
          }
          if (decay.kind === "wobble") state.wobble = env * 2.6;
          if (decay.kind === "fade") {
            state.brightness -= env * 0.12;
            state.snow = Math.max(state.snow, env * 0.3);
            state.saturation *= 1 - env * 0.35;
          }
          if (decay.kind === "colour") state.saturation *= 1 - Math.min(1, env * 1.6) * 0.92;
          if (decay.kind === "roll") state.roll = (easeRoll(k) * 1) % 1;
          settled = false;
          if (k >= 1) {
            decay = null;
            nextDecay = now + 13000 + Math.random() * 14000;
          }
        }
      }
      return { state, settled };
    };

    const render = (now: number) => {
      frame = 0;
      const p = latest.current;
      if (p.power !== wasPowered) {
        wasPowered = p.power;
        if (p.power) poweredAt = now;
        dirty = 3;
      }
      if (p.tuning && !wasTuning) tunedAt = now;
      if (!p.tuning && wasTuning) tunedAt = now;
      wasTuning = p.tuning;
      // Without a graphics card, a steady 24 (film's own rate) reads smoother than a ragged 30.
      if (now - last < (scaleFor() ? FRAME_MS : 1000 / 24) - 2) {
        schedule();
        return;
      }
      last = now;
      if (p.scene.id !== sceneId) {
        sceneId = p.scene.id;
        dirty = 3;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      const moving = p.power ? p.scene.draw(ctx, camera.width, camera.height, now) : false;
      const { state, settled } = signal(now);
      receiver.show(camera, state);
      // Keep going while anything moves; a few more frames let the phosphors fade.
      if (moving && !still) dirty = 3;
      else if (!settled) dirty = 3;
      else dirty -= 1;
      if (dirty > 0 || (p.power && !still && !decay && now < nextDecay && nextDecay - now < 200)) schedule();
      // Otherwise, rest until something changes, or the next episode of decay is due.
      else if (p.power && !still) window.setTimeout(() => schedule(), Math.max(50, nextDecay - now));
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };
    wake.current = () => {
      dirty = 3;
      schedule();
    };

    const observer = new ResizeObserver(fit);
    observer.observe(screen);
    fit();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      wake.current = () => {};
    };
  }, []);

  // Any change of scene, power, channel or knob wakes the broadcast.
  useEffect(() => {
    wake.current();
  }, [props.scene, props.power, props.tuning, props.snow, props.weak, props.color, props.tint]);

  return <canvas ref={canvas} className="broadcast" aria-hidden="true" />;
}

/** The picture slides up a whole frame and is caught, as a vertical hold letting go does. */
function easeRoll(k: number) {
  const x = Math.min(1, Math.max(0, k));
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}
