/**
 * Art from The Last Dev Team on Mars, the game this show is plugging: Pimm, the rover's
 * turntable, the Martian dusk and the habitat's appliances. Loaded once, behind the
 * "Please stand by" card, and drawn by the studio camera like anything else.
 */
const NAMES = [
  "pim-idle.png",
  "pim-walk.png",
  ...Array.from({ length: 8 }, (_, i) => `rover-${i}.png`),
  "mars-wide.jpg",
  "home-dusk.jpg",
  "home-storm.jpg",
  "office.jpg",
  "bunker.jpg",
  "toaster-nobread.jpg",
  "toaster-ready.jpg",
  "coffee-err.jpg",
  "kitchen.jpg",
  "you.png",
  "wick.png",
  "rover-bay.jpg",
  "world.jpg",
  "inside.jpg",
  "oxygen-alert.jpg",
  "toaster-smoke.jpg",
  "crew-jo.png",
  "crew-sana.png",
  "crew-priya.png",
  "crew-marcus.png",
  "crew-okafor.png",
] as const;

export type ArtName = (typeof NAMES)[number];

const images = new Map<string, HTMLImageElement>();
let loading: Promise<void> | null = null;

/** Starts loading every picture; resolves when they've all arrived (or failed: the show goes on). */
export function loadArt(): Promise<void> {
  loading ??= Promise.all(
    NAMES.map(
      (name) =>
        new Promise<void>((resolve) => {
          const image = new Image();
          image.decoding = "async";
          image.onload = () => {
            images.set(name, image);
            resolve();
          };
          image.onerror = () => resolve();
          image.src = `/mars/${name}`;
        }),
    ),
  ).then(() => undefined);
  return loading;
}

/** A picture, if it has loaded. */
export function art(name: ArtName): HTMLImageElement | null {
  return images.get(name) ?? null;
}

/** Draws a picture to cover a rectangle, cropping what doesn't fit, from a focal point. */
export function cover(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, w: number, h: number, fx = 0.5, fy = 0.5, zoom = 1) {
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight) * zoom;
  const sw = w / scale;
  const sh = h / scale;
  const sx = Math.max(0, Math.min(image.naturalWidth - sw, image.naturalWidth * fx - sw / 2));
  const sy = Math.max(0, Math.min(image.naturalHeight - sh, image.naturalHeight * fy - sh / 2));
  ctx.drawImage(image, sx, sy, sw, sh, x, y, w, h);
}
