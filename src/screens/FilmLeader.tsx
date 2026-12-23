import { useEffect, useState } from "react";
import { sfx } from "../audio/sfx";
import { episodeTitle } from "../game/episode";
import { prefersReducedMotion } from "../tv/reducedMotion";

const LEAD_IN_MS = 250;
const BEAT_MS = 420;
/** The last thing you see before the quiz, so it gets time to land. */
const BUMPER_MS = 3000;
const COUNTS = [3, 2, 1];
export const LEADER_MS = LEAD_IN_MS + BEAT_MS * COUNTS.length + BUMPER_MS;

const ARCS = ["#e8361f", "#f26a1b", "#f5b301", "#6f9a12", "#00a39b", "#1f4fbf", "#a5249b"];

/** Grey film leader, then the picture snaps into color for the show's open. */
export function FilmLeader() {
  const [index, setIndex] = useState(-1);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setIndex(COUNTS.length);
      return;
    }
    const timers = COUNTS.map((_, i) =>
      window.setTimeout(() => {
        setIndex(i);
        sfx.countdown(false);
      }, LEAD_IN_MS + i * BEAT_MS),
    );
    timers.push(
      window.setTimeout(() => {
        setIndex(COUNTS.length);
        sfx.sting();
      }, LEAD_IN_MS + COUNTS.length * BEAT_MS),
    );
    return () => timers.forEach(clearTimeout);
  }, []);

  const count = COUNTS[index];

  if (index >= COUNTS.length) {
    return (
      <div className="bumper" role="status" aria-label={`In full color: ${episodeTitle}`}>
        <div className="bumper__arcs" aria-hidden="true">
          {ARCS.map((color, i) => (
            <span key={color} style={{ "--c": color, "--i": i } as React.CSSProperties} />
          ))}
        </div>
        <div className="bumper__text" aria-hidden="true">
          <p className="bumper__in">Brought to you</p>
          <p className="bumper__color">in full color</p>
          <p className="bumper__host">{episodeTitle}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="leader" role="status" aria-label="The show is starting.">
      <div className="leader__frame" aria-hidden="true">
        <span className="leader__h" />
        <span className="leader__v" />
        {count !== undefined && <span key={index} className="leader__sweep" />}
        <span className="leader__ring leader__ring--outer" />
        <span className="leader__ring" />
        {count !== undefined ? <span className="leader__count">{count}</span> : <span className="leader__wait">Stand by</span>}
      </div>
    </div>
  );
}
