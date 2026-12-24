import { art, cover, type ArtName } from "./art";
import { fit, fitLines, SANS, SHOW, type Ctx } from "./paint";

export const paper = "#fff2d5", ink = "#15142a", orange = "#ff6239", gold = "#ffcc56";

export function still(ctx: Ctx, w: number, h: number, name: ArtName, fx = .5, zoom = 1, fy = .5) {
  const image = art(name);
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, w, h);
  if (image) cover(ctx, image, 0, 0, w, h, fx, fy, zoom);
}

export function actor(ctx: Ctx, name: ArtName, x: number, feet: number, height: number) {
  const image = art(name);
  if (!image) return;
  const width = height * image.naturalWidth / image.naturalHeight;
  ctx.drawImage(image, x - width / 2, feet - height, width, height);
}

export function label(ctx: Ctx, text: string, x: number, y: number, width: number, size: number, color = paper, style: "title" | "sans" | "mono" = "sans", align: CanvasTextAlign = "center") {
  fit(ctx, text, s => style === "title" ? `italic 900 ${s}px ${SHOW}` : `800 ${s}px ${style === "mono" ? "monospace" : SANS}`, width, Math.round(size), 7);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y, width);
}

export function headline(ctx: Ctx, text: string, x: number, y: number, width: number, max: number, color = paper) {
  const font = (size: number) => `italic 900 ${size}px ${SHOW}`;
  const {size, lines} = fitLines(ctx, text, font, width, 2, Math.round(max), 9);
  ctx.font = font(size);
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((line,i) => ctx.fillText(line, x, y + (i - (lines.length-1)/2)*size*1.05, width));
}

export function rays(ctx: Ctx, x: number, y: number, radius: number, turn: number, color: string) {
  ctx.fillStyle = color;
  for (let i = 0; i < 18; i++) {
    const angle = turn + i * Math.PI / 9;
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.arc(x,y,radius,angle,angle+.145);
    ctx.fill();
  }
}

export function stripe(ctx: Ctx, w: number, y: number, size: number) {
  [orange, gold, "#55ccb7"].forEach((color,i) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, y + i*size, w, size + .5);
  });
}
