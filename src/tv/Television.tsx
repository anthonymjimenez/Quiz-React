import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { stations, SHOW_STATION } from "../game/episode";
import { sfx, soundStore } from "../audio/sfx";
import { ChannelDial } from "./ChannelDial";
import { Broadcast } from "../broadcast/Broadcast";
import type { Scene } from "../broadcast/paint";
import { useAdaptiveQuality } from "./quality";
import { prefersReducedMotion } from "./reducedMotion";
import { LavaLamp } from "./LavaLamp";
import { lights } from "./lights";
import { MarsWindow } from "./MarsWindow";
import { AlarmClock } from "./Room";
import { ScoreCounter } from "./ScoreCounter";
import { TimeMeter } from "./TimeMeter";

export type Lamp = "right" | "wrong" | null;

interface TelevisionProps {
  power: boolean;
  onTogglePower: () => void;
  tuning: boolean;
  /** The colour the picture is currently throwing into the room. */
  glow: string;
  dial: number;
  quiet: boolean;
  onDial: (index: number) => void;
  seconds: number;
  clockLive: boolean;
  score: number;
  lamp: Lamp;
  /** Where the current answer is: being asked, locked in, or judged. */
  stage: "asking" | "locked" | "verdict";
  apron: ReactNode;
  /** What's on the air: drawn by the studio camera and shown through the receiver. */
  scene: Scene;
  /** The on-air controls: invisible buttons over the picture, for pointer, keyboard and screen readers. */
  children: ReactNode;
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
      // The whole room, at its depths: you lean, and the set turns very slightly toward you.
      const room = element.closest<HTMLElement>(".room");
      room?.style.setProperty("--look-x", (current.x / -11).toFixed(3));
      room?.style.setProperty("--look-y", (current.y / -7).toFixed(3));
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

/** The wall switch for the room lights. Off, the set is the only light in the room, which is also cheaper to draw. */
function LightSwitch() {
  const on = useSyncExternalStore(lights.subscribe, lights.get);
  return (
    <button
      type="button"
      className="switch"
      aria-pressed={on}
      aria-label="Room lights"
      title={on ? "Turn the lights off" : "Turn the lights on"}
      onClick={() => {
        sfx.lightSwitch();
        lights.toggle();
      }}
    >
      <span className="switch__lever" />
    </button>
  );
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

const portable = matchMedia("(max-width: 1000px) and (orientation: portrait), (max-height: 540px) and (orientation: landscape)");
function watchSize(onChange: () => void) {
  portable.addEventListener("change", onChange);
  return () => portable.removeEventListener("change", onChange);
}

export function Television({
  power,
  onTogglePower,
  tuning,
  glow,
  dial,
  quiet,
  onDial,
  seconds,
  clockLive,
  score,
  lamp,
  stage,
  apron,
  scene,
  children,
}: TelevisionProps) {
  const tube = useRef<HTMLDivElement>(null);
  useAdaptiveQuality();
  useGlassParallax(tube);
  const compact = useSyncExternalStore(watchSize, () => portable.matches);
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
      data-stage={stage}
      style={{ "--glow": glow } as React.CSSProperties}
    >
      <div className="wall" aria-hidden="true" />
      <div className="room__spill" aria-hidden="true" />
      <div className="room__tint room__tint--armed" aria-hidden="true" />
      <div className="room__tint room__tint--right" aria-hidden="true" />
      <div className="room__tint room__tint--wrong" aria-hidden="true" />
      <div className="room__boards" aria-hidden="true" />
      <div className="shelf" aria-hidden="true" />
      {!compact && <>
      <MarsWindow />
      <LightSwitch />
      <AlarmClock />
      <LavaLamp />
      </>}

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
            <div
              ref={tube}
              className={`tube${power ? " tube--on" : ""}${wasOn.current ? " tube--was-on" : ""}`}
            >
              <Broadcast scene={scene} power={power} tuning={tuning} color={color} tint={tint} quiet={quiet || stage !== "asking"} />
              <div className="picture" inert={!power}>
                {children}
              </div>
              {!power && <button type="button" className="tube__switch" tabIndex={-1} aria-hidden="true" onClick={onTogglePower} />}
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
              <small>Sol Brand Solid State · Model 68</small>
            </p>

            <div className="portable-id" aria-hidden="true">
              <b>KMRS · {stations[dial]?.number}</b>
              <span>{power ? stations[dial]?.title : "Standby"}</span>
            </div>
            <ChannelDial value={dial} onChange={onDial} />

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
              {compact && clockLive && <div className="portable-time" role="timer" aria-label={`${seconds} seconds left`} style={{ "--seconds": `${seconds * 10}%` } as React.CSSProperties}>
                <b>{dial === SHOW_STATION ? seconds : "Ⅱ"}</b>
              </div>}
              {!compact && <TimeMeter seconds={seconds} live={clockLive} />}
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
