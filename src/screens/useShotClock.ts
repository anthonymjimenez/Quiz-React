import { useEffect, useRef, useState } from "react";
import { sfx } from "../audio/sfx";
import { SHOT_CLOCK_SECONDS } from "../game/scoring";

const LOW_TIME = 3;

/** Counts down in real time, and pauses while the tab is hidden. */
export function useShotClock(running: boolean, resetKey: string, onExpire: () => void) {
  const [left, setLeft] = useState(SHOT_CLOCK_SECONDS);
  const leftRef = useRef(SHOT_CLOCK_SECONDS);
  const expire = useRef(onExpire);
  expire.current = onExpire;

  useEffect(() => {
    leftRef.current = SHOT_CLOCK_SECONDS;
    setLeft(SHOT_CLOCK_SECONDS);
  }, [resetKey]);

  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let shownSecond = Math.ceil(leftRef.current);
    const interval = window.setInterval(() => {
      const now = performance.now();
      // Capped, so the gap from a throttled or hidden tab can't eat the clock on return.
      const delta = Math.min((now - last) / 1000, 0.25);
      last = now;
      if (document.hidden) return;
      leftRef.current = Math.max(0, leftRef.current - delta);
      const second = Math.ceil(leftRef.current);
      if (second !== shownSecond) {
        shownSecond = second;
        setLeft(second);
        if (second > 0 && second <= LOW_TIME) sfx.tick();
      }
      if (leftRef.current <= 0) {
        window.clearInterval(interval);
        expire.current();
      }
    }, 100);
    return () => window.clearInterval(interval);
  }, [running, resetKey]);

  return { left, leftRef };
}
