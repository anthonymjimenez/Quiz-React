import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../tv/reducedMotion";

/** Eases a displayed number toward its target value. */
export function useCountUp(target: number, duration: number): number {
  const [value, setValue] = useState(target);
  const valueRef = useRef(target);

  useEffect(() => {
    if (prefersReducedMotion() || duration <= 0) {
      valueRef.current = target;
      setValue(target);
      return;
    }
    const from = valueRef.current;
    if (from === target) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      valueRef.current = Math.round(from + (target - from) * eased);
      setValue(valueRef.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return value;
}
