import { showClock } from "../game/timeline";
import { useEffect, useState } from "react";
import { CLOSE_AT_MS } from "../broadcast/billboard";
import { sfx } from "../audio/sfx";
import { openingSponsor } from "../content/sponsor";
import { episodeTitle } from "../game/episode";
import { prefersReducedMotion } from "../tv/reducedMotion";

const LEAD_IN_MS = 250;
const BEAT_MS = 420;
/** The last thing you see before the quiz, so it gets time to land. */
const BUMPER_MS = 1400;
const COUNTS = [3, 2, 1];
export const LEADER_MS = LEAD_IN_MS + BEAT_MS * COUNTS.length + BUMPER_MS;


/** Grey film leader, then the picture snaps into color for the show's open. */
export function FilmLeader() {
  const [closing, setClosing] = useState(false);
  const [index, setIndex] = useState(-1);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setIndex(COUNTS.length);
      return;
    }
    const timers = COUNTS.map((_, i) =>
      showClock.after(() => {
        setIndex(i);
        sfx.countdown(false);
      }, LEAD_IN_MS + i * BEAT_MS),
    );
    timers.push(
      showClock.after(() => setClosing(true), LEADER_MS + CLOSE_AT_MS + 380),
      showClock.after(() => {
        setIndex(COUNTS.length);
        sfx.press();
      }, LEAD_IN_MS + COUNTS.length * BEAT_MS),
      // Then a word from tonight's sponsor.
      showClock.after(() => {
        setIndex(COUNTS.length + 1);
        sfx.dial();
      }, LEAD_IN_MS + COUNTS.length * BEAT_MS + BUMPER_MS),
    );
    return () => timers.forEach(cancel => cancel());
  }, []);

  // The picture is drawn by the broadcast (scenes.ts); this keeps time and sound.
  return (
    <>
      {closing && <a className="sponsor-hit" aria-label={`Play ${openingSponsor.name.join(" ")}`} target="_blank" rel="noreferrer" href={openingSponsor.url} />}
      <p className="sr-only" role="status">
        {index > COUNTS.length
          ? `${openingSponsor.intro} ${openingSponsor.name.join(" ")}. ${Object.values(openingSponsor.pitch).join(" ")} ${openingSponsor.tagline}`
          : index === COUNTS.length
            ? `In full color: ${episodeTitle}`
            : "The show is starting."}
      </p>
    </>
  );
}
