// What every drawn picture needs: story cards, posters and certificates. Everything happens in the browser.
import { addressForPeople } from "@/lib/app-url";

/** Where people find the app, as it is printed on pictures */
export const SITE = (addressForPeople() ?? "https://quest.salyut.space").replace(/^https?:\/\/|\/+$/g, "");

/** A drawing on the page as a picture for the canvas. Styles of the page do not come along, only attributes do. */
export async function pictureOf(svg: SVGSVGElement, [x, y, w, h]: readonly number[], width: number, without?: string): Promise<HTMLImageElement> {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  if (without) copy.querySelector(without)?.remove();
  copy.removeAttribute("class");
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("viewBox", `${x} ${y} ${w} ${h}`);
  copy.setAttribute("width", String(width));
  copy.setAttribute("height", String((width * h) / w));
  const text = new XMLSerializer().serializeToString(copy).replaceAll("var(--font-tektur)", "Arial");
  return load(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`);
}

export function load(src: string): Promise<HTMLImageElement> {
  return new Promise((done, fail) => {
    const img = new Image();
    // Without it a photo from Cloudinary would lock the canvas
    if (/^https?:/.test(src)) img.crossOrigin = "anonymous";
    img.onload = () => done(img);
    img.onerror = () => fail(new Error("picture"));
    img.src = src;
  });
}

const family = (name: "tektur" | "onest") => `${getComputedStyle(document.documentElement).getPropertyValue(`--font-${name}`) || "Arial"}, sans-serif`;
export const big = (size: number) => `800 ${size}px ${family("tektur")}`;
export const plain = (size: number, weight = 600) => `${weight} ${size}px ${family("onest")}`;

export type Ctx = CanvasRenderingContext2D;

/** The largest size, from `size` down, in which the words fit */
export function fit(ctx: Ctx, text: string, size: number, width: number): number {
  ctx.font = big(size);
  const wide = ctx.measureText(text).width;
  return wide > width ? Math.floor((size * width) / wide) : size;
}

/** One line, or two when the name is long */
export function lines(ctx: Ctx, text: string, size: number, width: number): string[] {
  ctx.font = big(size);
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length < 2 || ctx.measureText(text).width <= width) return [text];
  const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
  const longest = (pair: string[]) => Math.max(...pair.map((p) => ctx.measureText(p).width));
  return cuts.sort((a, b) => longest(a) - longest(b))[0];
}

/** Lines no wider than `width` */
export function wrap(ctx: Ctx, text: string, width: number): string[] {
  const out = [""];
  for (const word of text.split(" ")) {
    const longer = out[out.length - 1] ? `${out[out.length - 1]} ${word}` : word;
    if (ctx.measureText(longer).width <= width || !out[out.length - 1]) out[out.length - 1] = longer;
    else out.push(word);
  }
  return out;
}

/** Letters with a thick lower edge, like the buttons of the app */
export function block(ctx: Ctx, text: string, x: number, y: number, depth: number, face: string, side: string) {
  ctx.fillStyle = side;
  for (let i = depth; i > 0; i -= 2) ctx.fillText(text, x, y + i);
  ctx.fillStyle = face;
  ctx.fillText(text, x, y);
}

/** An empty canvas, ready for these words. */
export async function start(words: string, w: number, h: number): Promise<{ canvas: HTMLCanvasElement; ctx: Ctx }> {
  // The letters have to be there first, or the canvas uses another font
  await Promise.all([document.fonts.load(big(60), words), document.fonts.load(plain(40), words), document.fonts.load(plain(40, 700), words)]);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext("2d")! };
}

export const toFile = (canvas: HTMLCanvasElement, name: string) =>
  new Promise<File>((done, fail) => canvas.toBlob((blob) => (blob ? done(new File([blob], `${name}.jpg`, { type: "image/jpeg" })) : fail(new Error("picture"))), "image/jpeg", 0.93));

/** Gives the picture to the phone's own share sheet, where Instagram and Facebook are. A computer saves it instead. */
export async function sendFile(file: File): Promise<"sent" | "closed" | "saved"> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return "sent";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "closed";
    }
  }
  saveFile(file);
  return "saved";
}

export function saveFile(file: File) {
  const url = URL.createObjectURL(file);
  const link = Object.assign(document.createElement("a"), { href: url, download: file.name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
