/**
 * The set's materials, grown procedurally once when the page loads: walnut
 * veneer, brushed and spun aluminium, and woven speaker cloth. There are still
 * no image files; these are drawn into canvases and handed to CSS as custom
 * properties (--tex-walnut, --tex-brushed, --tex-spun, --tex-cloth).
 */

/** A small, fast value noise with smooth interpolation, seeded so the set looks the same every visit. */
function makeNoise(seed: number) {
  const size = 256;
  const table = new Float32Array(size * size);
  let s = seed;
  const random = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < table.length; i++) table[i] = random();
  const at = (x: number, y: number) => table[((y & 255) << 8) | (x & 255)] ?? 0;
  const noise = (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * u;
    const b = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * u;
    return a + (b - a) * v;
  };
  const fbm = (x: number, y: number, octaves = 4) => {
    let total = 0;
    let amplitude = 0.5;
    let frequency = 1;
    for (let i = 0; i < octaves; i++) {
      total += noise(x * frequency, y * frequency) * amplitude;
      amplitude *= 0.5;
      frequency *= 2.03;
    }
    return total;
  };
  return { noise, fbm, random };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function paint(width: number, height: number, shade: (x: number, y: number) => [number, number, number, number?]): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const image = ctx.createImageData(width, height);
  const data = image.data;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b, a = 255] = shade(x, y);
      const i = (y * width + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = a;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/**
 * Flat-sawn American walnut: cathedral arches where the saw cut across the
 * growth rings, fine straight grain between them, and open pores.
 */
function walnut(width: number, height: number): HTMLCanvasElement {
  const { noise, fbm } = makeNoise(1968);
  const arches = [0.3, 0.78].map((centre) => centre * width);
  return paint(width, height, (x, y) => {
    const warp = fbm(x * 0.003, y * 0.012) * 90;
    // The growth rings bow up into broad, soft arches where the saw crossed them.
    let figure = 0;
    let weight = 0;
    for (const centre of arches) {
      const near = Math.exp(-(((x - centre) / (width * 0.22)) ** 2));
      figure += near * (((x - centre) / width) ** 2 * 700);
      weight += near;
    }
    const ring = (y * 0.8 - figure / Math.max(0.3, weight) + warp) * 0.034;
    const latewood = Math.pow(0.5 + 0.5 * Math.sin(ring * Math.PI * 2), 2.2);
    // Long straight streaks of grain, and the pores that open along them.
    const streak = fbm(x * 0.0018, y * 0.42, 4);
    const pores = noise(x * 0.7, y * 2.6) > 0.94 ? 0.18 : 0;
    const tone = fbm(x * 0.0009, y * 0.003, 2);
    const dark = Math.min(1, latewood * 0.3 + streak * 0.55 + pores + (1 - tone) * 0.3);
    return [mix(138, 52, dark), mix(84, 29, dark), mix(46, 15, dark)];
  });
}

/** Brushed aluminium: long, fine streaks along the grain of the brush, every row a little different. */
function brushed(width: number, height: number): HTMLCanvasElement {
  const { noise, random } = makeNoise(42);
  const rows = Array.from({ length: height }, () => random());
  return paint(width, height, (x, y) => {
    const streak = noise(x * 0.012, y * 1.7) * 0.6 + (rows[y] ?? 0.5) * 0.4;
    const fleck = noise(x * 0.9, y * 2.3) * 0.18;
    const value = 178 + streak * 58 + fleck * 30;
    return [value, value, value + 3];
  });
}

/** Spun aluminium, for knob caps: concentric turning marks round the centre. */
function spun(size: number): HTMLCanvasElement {
  const { noise } = makeNoise(7);
  const c = size / 2;
  return paint(size, size, (x, y) => {
    const r = Math.hypot(x - c, y - c);
    const rings = noise(r * 1.6, 3.7) * 0.65 + noise(r * 0.22, 9.1) * 0.35;
    const value = 170 + rings * 75;
    return [value, value, value + 4, r > c ? 0 : 255];
  });
}

/**
 * Speaker cloth, late-60s style: a dark basket weave with a gold lurex thread
 * running through it every so often.
 */
function cloth(size: number): HTMLCanvasElement {
  const { random } = makeNoise(3);
  const pitch = 3;
  const threads = size / pitch;
  // A gold thread every so often, in both directions.
  const gold = Array.from({ length: threads }, (_, i) => i % 8 === 3);
  const slub = Array.from({ length: threads }, () => 0.85 + random() * 0.3);
  return paint(size, size, (x, y) => {
    const column = Math.floor(x / pitch);
    const row = Math.floor(y / pitch);
    // Plain weave: over one, under one.
    const over = (column + row) % 2 === 0;
    const across = over ? (x % pitch + 0.5) / pitch : (y % pitch + 0.5) / pitch;
    const crown = Math.sin(across * Math.PI);
    const thread = over ? column : row;
    const base: [number, number, number] = gold[thread] ? [150, 116, 58] : [64, 48, 34];
    const light = (0.4 + crown * 0.6) * (slub[thread] ?? 1);
    return [base[0] * light, base[1] * light, base[2] * light];
  });
}

function toUrl(canvas: HTMLCanvasElement): Promise<string> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob ? URL.createObjectURL(blob) : canvas.toDataURL()), "image/png");
  });
}

export interface Materials {
  walnut: string;
  brushed: string;
  spun: string;
  cloth: string;
}

let made: Promise<Materials> | null = null;

/** Grows the materials (once) and puts them on the page for CSS to use. */
export function loadMaterials(): Promise<Materials> {
  made ??= (async () => {
    // Let the first frame paint before doing the work.
    await new Promise((resolve) => setTimeout(resolve, 0));
    const materials: Materials = {
      walnut: await toUrl(walnut(900, 560)),
      brushed: await toUrl(brushed(512, 256)),
      spun: await toUrl(spun(256)),
      cloth: await toUrl(cloth(96)),
    };
    const root = document.documentElement.style;
    root.setProperty("--tex-walnut", `url(${materials.walnut})`);
    root.setProperty("--tex-brushed", `url(${materials.brushed})`);
    root.setProperty("--tex-spun", `url(${materials.spun})`);
    root.setProperty("--tex-cloth", `url(${materials.cloth})`);
    document.documentElement.dataset.materials = "ready";
    return materials;
  })();
  return made;
}
