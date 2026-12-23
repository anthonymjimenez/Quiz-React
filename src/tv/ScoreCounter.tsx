import { useEffect, useRef, useState } from "react";

const PLACES = [10000, 1000, 100, 10, 1];
/** Enough repeats of 0 to 9 for a drum to keep rolling forward past nine. */
const STRIP = Array.from({ length: 40 }, (_, i) => i % 10);

/**
 * One number wheel. A digit that wraps from nine to zero rolls forward onto the
 * next cycle of the strip, then quietly snaps back once it has stopped.
 */
function Drum({ count }: { count: number }) {
  const digit = count % 10;
  const [position, setPosition] = useState(10 + digit);
  const [rolling, setRolling] = useState(true);
  const previous = useRef(count);

  useEffect(() => {
    if (count === previous.current) return;
    const forward = count > previous.current;
    previous.current = count;
    setRolling(true);
    setPosition((current) => {
      const base = current - (current % 10);
      if (!forward) return 10 + digit;
      return base + digit > current ? base + digit : base + 10 + digit;
    });
  }, [count, digit]);

  return (
    <span className="drum">
      <span
        className={`drum__strip${rolling ? " drum__strip--rolling" : ""}`}
        style={{ "--position": position } as React.CSSProperties}
        onTransitionEnd={() => {
          setRolling(false);
          setPosition(10 + digit);
        }}
      >
        {STRIP.map((value, i) => (
          <span key={i}>{value}</span>
        ))}
      </span>
    </span>
  );
}

export function ScoreCounter({ value }: { value: number }) {
  return (
    <div className="counter" role="img" aria-label={`Score: ${value} points`}>
      {PLACES.map((place) => (
        <Drum key={place} count={Math.floor(value / place)} />
      ))}
    </div>
  );
}
