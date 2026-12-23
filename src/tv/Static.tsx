import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "./reducedMotion";

const WIDTH = 200;
const HEIGHT = 150;
const FRAME_MS = 45;

/** Real snow: random grey pixels on a tiny canvas, scaled up. Only runs while it's visible. */
export function Static({ active, faint = false }: { active: boolean; faint?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if ((!active && !faint) || !canvas || !ctx) return;

    const image = ctx.createImageData(WIDTH, HEIGHT);
    // Whole pixels at a time: four times fewer writes than per-channel.
    const pixels = new Uint32Array(image.data.buffer);
    const paint = () => {
      for (let i = 0; i < pixels.length; i++) {
        const value = (Math.random() * 235) | 0;
        pixels[i] = 0xff000000 | (value << 16) | (value << 8) | value;
      }
      ctx.putImageData(image, 0, 0);
    };

    paint();
    if (prefersReducedMotion()) return;
    let frame = 0;
    let last = 0;
    const tick = (time: number) => {
      frame = requestAnimationFrame(tick);
      if (time - last < FRAME_MS) return;
      last = time;
      paint();
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, faint]);

  return <canvas ref={ref} width={WIDTH} height={HEIGHT} className={`static${active ? " static--on" : faint ? " static--faint" : ""}`} aria-hidden="true" />;
}
