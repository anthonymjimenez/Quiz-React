import { useRef } from "react";
import { SHOT_CLOCK_SECONDS } from "../game/scoring";

const SWEEP = 50;
const PIVOT_Y = 138;
const SCALE = 118;
const TICKS = Array.from({ length: SHOT_CLOCK_SECONDS * 2 + 1 }, (_, i) => i / 2);
const LABELS = [0, 2, 4, 6, 8, 10];
const RED_ZONE = 3;

function polar(angle: number, radius: number) {
  const radians = ((angle - 90) * Math.PI) / 180;
  return { x: 100 + radius * Math.cos(radians), y: PIVOT_Y + radius * Math.sin(radians) };
}

const angleFor = (seconds: number) => (seconds / SHOT_CLOCK_SECONDS) * SWEEP * 2 - SWEEP;

function arc(from: number, to: number, radius: number) {
  const start = polar(angleFor(from), radius);
  const end = polar(angleFor(to), radius);
  return `M${start.x} ${start.y}A${radius} ${radius} 0 0 1 ${end.x} ${end.y}`;
}

/**
 * An analog panel meter. The needle sweeps steadily down, snaps back up on a
 * new question, and rests at zero with no clock running.
 */
export function TimeMeter({ seconds, live }: { seconds: number; live: boolean }) {
  const previous = useRef(seconds);
  const snapping = seconds > previous.current;
  previous.current = seconds;
  return (
    <div
      className={`meter${live ? " meter--live" : ""}`}
      role="timer"
      aria-label={live ? `${seconds} seconds left` : "Shot clock not running"}
    >
      <svg viewBox="0 0 200 92" aria-hidden="true">
        <path d={arc(0, RED_ZONE, SCALE)} className="meter__red" />
        <path d={arc(RED_ZONE, SHOT_CLOCK_SECONDS, SCALE)} className="meter__arc" />
        {TICKS.map((tick) => {
          const major = tick % 2 === 0;
          const a = polar(angleFor(tick), SCALE);
          const b = polar(angleFor(tick), SCALE - (major ? 10 : 5));
          return <line key={tick} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={tick <= RED_ZONE ? "meter__tick meter__tick--red" : "meter__tick"} />;
        })}
        {LABELS.map((tick) => {
          const at = polar(angleFor(tick), SCALE - 21);
          return (
            <text key={tick} x={at.x} y={at.y + 4} className={tick <= RED_ZONE ? "meter__num meter__num--red" : "meter__num"}>
              {tick}
            </text>
          );
        })}
        <text x="100" y="72" className="meter__unit">
          SECONDS
        </text>
      </svg>
      {/* The needle is its own layer, turned by the compositor: moving it never redraws the dial. */}
      <svg
        className={`meter__needle${snapping ? " meter__needle--snap" : ""}`}
        viewBox="0 0 200 92"
        aria-hidden="true"
        style={{ transform: `rotate(${live ? angleFor(seconds) : -SWEEP - 3}deg)` }}
      >
        <line x1="100" y1="138" x2="100" y2="16" />
      </svg>
      <div className="meter__glass" />
    </div>
  );
}
