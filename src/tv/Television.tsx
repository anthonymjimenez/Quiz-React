import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { sfx, soundStore } from "../audio/sfx";
import { ChannelDial } from "./ChannelDial";
import { useAdaptiveQuality } from "./quality";
import { prefersReducedMotion } from "./reducedMotion";
import { AlarmClock, LavaLamp } from "./Room";
import { ScoreCounter } from "./ScoreCounter";
import { Static } from "./Static";
import { TimeMeter } from "./TimeMeter";

export type Lamp = "right" | "wrong" | null;

interface TelevisionProps {
  power: boolean;
  onTogglePower: () => void;
  tuning: boolean;
  /** Nothing on this channel: all snow. */
  snow: boolean;
  /** A poor signal: a little snow stays on the picture. */
  weak: boolean;
  /** The colour the picture is currently throwing into the room. */
  glow: string;
  dial: number;
  dialLocked: boolean;
  onDial: (index: number) => void;
  seconds: number;
  clockLive: boolean;
  score: number;
  lamp: Lamp;
  apron: ReactNode;
  children: ReactNode;
}

/** High, because the soft-light blend only lets it touch the midtones of the picture. */
const RASTER_DEPTH = 0.42;

/** A small tile of film grain, generated once so there's no image to download. */
function useGrain(ref: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 160;
    const ctx = canvas.getContext("2d");
    if (!ctx || !ref.current) return;
    const image = ctx.createImageData(160, 160);
    for (let i = 0; i < image.data.length; i += 4) {
      const value = Math.random() * 255;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = value;
      image.data[i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    ref.current.style.setProperty("--grain", `url(${canvas.toDataURL()})`);
  }, [ref]);
}

/**
 * The raster: a soft beam profile, drawn once for this screen's exact device
 * pixels. It's blended so it fades out in bright areas, where a real tube's beam
 * blooms and fills the gaps. Plain stripes look like fabric, and shimmer at
 * fractional sizes.
 */
function useRaster(ref: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const ratio = window.devicePixelRatio || 1;
    const period = ratio >= 2 ? 4 : 3;
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = period;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const image = ctx.createImageData(1, period);
    for (let y = 0; y < period; y++) {
      const beam = Math.sin((Math.PI * (y + 0.5)) / period);
      image.data[y * 4 + 3] = Math.round(255 * RASTER_DEPTH * beam * beam);
    }
    ctx.putImageData(image, 0, 0);
    element.style.setProperty("--raster", `url(${canvas.toDataURL()})`);
    element.style.setProperty("--raster-size", `${1 / ratio}px ${period / ratio}px`);
  }, [ref]);
}

/** The reflections in the glass shift very slightly as you move, as they would. */
function useGlassParallax(ref: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const element = ref.current;
    if (!element || prefersReducedMotion() || !matchMedia("(pointer: fine)").matches) return;
    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    let frame = 0;
    const tick = () => {
      current.x += (target.x - current.x) * 0.07;
      current.y += (target.y - current.y) * 0.07;
      element.style.setProperty("--glass-x", `${current.x.toFixed(2)}px`);
      element.style.setProperty("--glass-y", `${current.y.toFixed(2)}px`);
      const settled = Math.abs(target.x - current.x) + Math.abs(target.y - current.y) < 0.05;
      frame = settled ? 0 : requestAnimationFrame(tick);
    };
    const onMove = (event: PointerEvent) => {
      target.x = (event.clientX / window.innerWidth - 0.5) * -22;
      target.y = (event.clientY / window.innerHeight - 0.5) * -14;
      if (!frame) frame = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, [ref]);
}

/** A real picture control: a rotary knob over a native range input, so keys and screen readers work. */
function PictureKnob({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  const turn = ((value - min) / (max - min)) * 270 - 135;
  return (
    <label className="mini-knob">
      <span className="mini-knob__body" style={{ transform: `rotate(${turn}deg)` }} />
      <input type="range" className="mini-knob__range" aria-label={label} min={min} max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} />
      <span className="engraved engraved--small">{label}</span>
    </label>
  );
}

type Glitch = "tear" | "band" | "ghost" | "roll";

/**
 * An analog signal is never perfect. Every few seconds it stumbles: a sync tear,
 * a band of snow, a ghost of the picture. A full vertical roll only happens when
 * you're not in the middle of answering.
 */
function useSignalLife(ref: React.RefObject<HTMLDivElement | null>, on: boolean, settled: boolean) {
  const canRoll = useRef(settled);
  canRoll.current = settled;

  useEffect(() => {
    const tube = ref.current;
    if (!tube || !on || prefersReducedMotion()) return;
    let timer = 0;
    const durations: Record<Glitch, number> = { tear: 240, band: 300, ghost: 520, roll: 620 };

    const next = () => {
      timer = window.setTimeout(() => {
        const kinds: Glitch[] = canRoll.current ? ["tear", "band", "ghost", "roll"] : ["tear", "band", "ghost"];
        const kind = kinds[Math.floor(Math.random() * kinds.length)] ?? "band";
        tube.style.setProperty("--band-y", `${Math.round(8 + Math.random() * 76)}%`);
        tube.style.setProperty("--band-h", `${Math.round(3 + Math.random() * 9)}%`);
        tube.dataset.glitch = kind;
        sfx.crackle();
        window.setTimeout(() => delete tube.dataset.glitch, durations[kind]);
        next();
      }, 2400 + Math.random() * 4200);
    };
    next();
    return () => {
      window.clearTimeout(timer);
      delete tube.dataset.glitch;
    };
  }, [ref, on]);
}

function Screw({ turn }: { turn: number }) {
  return <span className="screw" style={{ "--turn": `${turn}deg` } as React.CSSProperties} />;
}

function Jewel({ color, lit, label }: { color: "green" | "red" | "amber"; lit: boolean; label: string }) {
  return (
    <span className="jewel-wrap">
      <span className={`jewel jewel--${color}${lit ? " jewel--lit" : ""}`} />
      <span className="engraved engraved--small">{label}</span>
    </span>
  );
}

export function Television({
  power,
  onTogglePower,
  tuning,
  snow,
  weak,
  glow,
  dial,
  dialLocked,
  onDial,
  seconds,
  clockLive,
  score,
  lamp,
  apron,
  children,
}: TelevisionProps) {
  const tube = useRef<HTMLDivElement>(null);
  useAdaptiveQuality();
  useGrain(tube);
  useRaster(tube);
  useGlassParallax(tube);
  useSignalLife(tube, power, dialLocked === false);
  const sound = useSyncExternalStore(soundStore.subscribe, soundStore.get);
  // The dot only lingers if the set has actually been on.
  const wasOn = useRef(power);
  if (power) wasOn.current = true;
  const [color, setColor] = useState(100);
  const [tint, setTint] = useState(0);

  return (
    <div
      className={`room${power ? " room--on" : " room--off"}`}
      data-lamp={lamp ?? "none"}
      style={{ "--glow": glow } as React.CSSProperties}
    >
      <div className="wall" aria-hidden="true" />
      <div className="room__spill" aria-hidden="true" />
      <div className="room__boards" aria-hidden="true" />
      <div className="shelf" aria-hidden="true" />
      <AlarmClock />
      <LavaLamp />

      <div className="tv" data-tuning={tuning}>
        <svg className="antenna" viewBox="0 0 300 120" aria-hidden="true">
          <g className="antenna__rod antenna__rod--left">
            <line x1="150" y1="112" x2="38" y2="10" />
            <circle cx="38" cy="10" r="3.2" />
          </g>
          <g className="antenna__rod antenna__rod--right">
            <line x1="150" y1="112" x2="238" y2="3" />
            <circle cx="238" cy="3" r="3.2" />
          </g>
          <path className="antenna__base" d="M122 120c0-12 12-17 28-17s28 5 28 17z" />
        </svg>

        <div className="tv__light" aria-hidden="true" />
        <div className="cabinet">
          <div className="bezel">
            <div ref={tube} className={`tube${power ? " tube--on" : ""}${wasOn.current ? " tube--was-on" : ""}`}>
              <div
                className="signal"
                style={color === 100 && tint === 0 ? undefined : { filter: `saturate(${color}%) hue-rotate(${tint}deg)` }}
              >
                <div className="picture" inert={!power}>
                  {children}
                </div>
                <Static active={power && (tuning || snow)} faint={power && weak} />
              </div>
              {!power && <button type="button" className="tube__switch" tabIndex={-1} aria-hidden="true" onClick={onTogglePower} />}
              <div className="tube__scan" aria-hidden="true" />
              <div className="tube__grain" aria-hidden="true" />
              <div className="tube__band" aria-hidden="true" />
              <div className="tube__flicker" aria-hidden="true" />
              <div className="tube__hum" aria-hidden="true" />
              <div className="tube__edge" aria-hidden="true" />
              <div className="tube__glass" aria-hidden="true" />
            </div>
          </div>

          <aside className="panel" aria-label="Television controls">
            <Screw turn={24} />
            <Screw turn={-51} />
            <Screw turn={78} />
            <Screw turn={-12} />

            <p className="badge" aria-hidden="true">
              <span className="badge__color">
                <i>C</i>
                <i>O</i>
                <i>L</i>
                <i>O</i>
                <i>R</i>
              </span>
              <small>Who Knew Solid State · Model 68</small>
            </p>

            <ChannelDial value={dial} disabled={dialLocked} onChange={onDial} />

            <div className="panel__small-knobs">
              <button type="button" className={`mini-knob${power ? "" : " mini-knob--waiting"}`} aria-pressed={power} aria-label="Power" onClick={onTogglePower}>
                <span className="mini-knob__body" style={{ transform: `rotate(${power ? 42 : -42}deg)` }} />
                <span className="engraved engraved--small">Power</span>
              </button>
              <button type="button" className="mini-knob" aria-pressed={sound} aria-label="Sound" onClick={() => soundStore.toggle()}>
                <span className="mini-knob__body" style={{ transform: `rotate(${sound ? 42 : -42}deg)` }} />
                <span className="engraved engraved--small">Sound</span>
              </button>
              <PictureKnob label="Color" value={color} min={0} max={160} onChange={setColor} />
              <PictureKnob label="Tint" value={tint} min={-60} max={60} onChange={setTint} />
            </div>

            <div className="panel__instruments">
              <TimeMeter seconds={seconds} live={clockLive} />
              <div className="panel__score">
                <span className="engraved engraved--small">Score</span>
                <ScoreCounter value={score} />
              </div>
            </div>

            <div className="panel__lamps">
              <Jewel color="green" lit={power && lamp === "right"} label="Right" />
              <Jewel color="red" lit={power && lamp === "wrong"} label="Wrong" />
              <Jewel color="amber" lit={power} label="On" />
            </div>

            <div className="grille" aria-hidden="true" />
          </aside>

          <div className="apron">{apron}</div>
        </div>
        <div className="tv__feet" aria-hidden="true">
          <span />
          <span />
        </div>
      </div>
    </div>
  );
}
