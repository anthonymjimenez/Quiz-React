import { useEffect, useRef, useState } from "react";
import { stations } from "../game/episode";

const STEP = 360 / stations.length;

interface ChannelDialProps {
  value: number;
  disabled: boolean;
  onChange: (index: number) => void;
}

/**
 * A detented rotary dial. The numbers are native radio buttons, so arrow keys
 * and screen readers just work. The knob can also be clicked or dragged.
 */
export function ChannelDial({ value, disabled, onChange }: ChannelDialProps) {
  // Rotation accumulates, so going from the last channel to the first turns one click forward.
  const [rotation, setRotation] = useState(value * STEP);
  const previous = useRef(value);
  const knob = useRef<HTMLDivElement>(null);
  const drag = useRef({ moved: false });

  useEffect(() => {
    const count = stations.length;
    const delta = ((value - previous.current + count + count / 2) % count) - count / 2;
    previous.current = value;
    setRotation((current) => current + delta * STEP);
  }, [value]);

  const channelAt = (event: React.PointerEvent) => {
    const box = knob.current?.getBoundingClientRect();
    if (!box) return value;
    const angle = Math.atan2(event.clientX - (box.left + box.width / 2), box.top + box.height / 2 - event.clientY);
    const degrees = ((angle * 180) / Math.PI + 360) % 360;
    return Math.round(degrees / STEP) % stations.length;
  };

  return (
    <fieldset className="dial" disabled={disabled}>
      <legend className="engraved dial__legend">Channel</legend>
      <div className="dial__face">
        {stations.map((station, index) => (
          <label key={station.number} className="dial__stop" style={{ "--a": `${index * STEP}deg` } as React.CSSProperties}>
            <input type="radio" name="channel" checked={value === index} onChange={() => onChange(index)} />
            <span aria-hidden="true">{station.number}</span>
            <span className="sr-only">Channel {station.number}</span>
          </label>
        ))}
        <div
          ref={knob}
          className="knob"
          aria-hidden="true"
          onPointerDown={(event) => {
            if (disabled) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current.moved = false;
          }}
          onPointerMove={(event) => {
            if (disabled || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
            const next = channelAt(event);
            if (next !== value) {
              drag.current.moved = true;
              onChange(next);
            }
          }}
          onPointerUp={() => {
            if (!disabled && !drag.current.moved) onChange((value + 1) % stations.length);
          }}
        >
          <div className="knob__skirt" style={{ transform: `rotate(${rotation}deg)` }}>
            <span className="knob__pointer" />
          </div>
          {/* The sheen stays still as the knob turns, as light on real metal would. */}
          <div className="knob__cap" />
        </div>
      </div>
    </fieldset>
  );
}
