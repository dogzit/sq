import { isFestive } from "@/lib/events";
import { PILLARS, type Pillar } from "@/lib/pillars";
import type { WeekRecap } from "@/lib/recap";
import { monthName, timeWords, weekDays } from "@/lib/time-words";

// Draws the cards that people put into their stories. Everything happens in the browser: no picture leaves
// the phone until its owner sends it. A week has numbers only, and a month has only the owner's own photos.

export const STORY = { w: 1080, h: 1920 };
/** Left and right edge of the words */
const EDGE = 80;
const SITE = "zugazuni.vercel.app";

/** Three moods of the same picture */
export const LOOKS = {
  night: {
    name: "Шөнө",
    sky: ["#070713", "#1B1446", "#54307F"],
    disc: "#2C2063",
    ink: "#FFFFFF",
    soft: "#CFC6EE",
    number: "#C8FF3D",
    depth: "#557A00",
    line: "#0B0A16",
    wire: "#5A4B96",
    foot: "#FFFFFF",
    city: { far: "#33276A", mid: "#1E1747", near: "#0B0A16", window: "#FFD37A" },
  },
  dawn: {
    name: "Үүр",
    sky: ["#3A1D6E", "#D2487E", "#FFB36B"],
    disc: "#FFD58A",
    ink: "#FFFFFF",
    soft: "#FFE3D3",
    number: "#FFF3D6",
    depth: "#A3224F",
    line: "#2B0E3F",
    wire: "#1E0A2E",
    foot: "#FFFFFF",
    city: { far: "#A03F7C", mid: "#5F2566", near: "#241037", window: "#FFD98A" },
  },
  volt: {
    name: "Лайм",
    sky: ["#C8FF3D", "#C8FF3D", "#B4EE22"],
    disc: "#E4FF9B",
    ink: "#14170A",
    soft: "#3C4A10",
    number: "#14170A",
    depth: "#8DBD0E",
    line: "#C8FF3D",
    wire: "#14170A",
    foot: "#C8FF3D",
    city: { far: "#9FD31C", mid: "#6F980B", near: "#14170A", window: "#C8FF3D" },
  },
} as const;
export type Look = keyof typeof LOOKS;
export const LOOK_KEYS = Object.keys(LOOKS) as Look[];

const PILLAR_COLOR: Record<Pillar, string> = { MOVE: "#C8FF3D", CREATE: "#FF5C9E", CONNECT: "#5CB8FF", KIND: "#FFC83D", EXPLORE: "#A98BFF" };

/** A drawing on the page as a picture for the canvas. Styles of the page do not come along, only attributes do. */
async function pictureOf(svg: SVGSVGElement, [x, y, w, h]: readonly number[], width: number, without?: string): Promise<HTMLImageElement> {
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

function load(src: string): Promise<HTMLImageElement> {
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
const big = (size: number) => `800 ${size}px ${family("tektur")}`;
const plain = (size: number, weight = 600) => `${weight} ${size}px ${family("onest")}`;

type Ctx = CanvasRenderingContext2D;
// Fixed spots, so a card looks the same every time it is drawn
const spot = (i: number, k: number) => ((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1 + 1) % 1;

/** The largest size, from `size` down, in which the words fit */
function fit(ctx: Ctx, text: string, size: number, width: number): number {
  ctx.font = big(size);
  const wide = ctx.measureText(text).width;
  return wide > width ? Math.floor((size * width) / wide) : size;
}

/** One line, or two when the name is long */
function lines(ctx: Ctx, text: string, size: number, width: number): string[] {
  ctx.font = big(size);
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length < 2 || ctx.measureText(text).width <= width) return [text];
  const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
  const longest = (pair: string[]) => Math.max(...pair.map((p) => ctx.measureText(p).width));
  return cuts.sort((a, b) => longest(a) - longest(b))[0];
}

/** Lines no wider than `width` */
function wrap(ctx: Ctx, text: string, width: number): string[] {
  const out = [""];
  for (const word of text.split(" ")) {
    const longer = out[out.length - 1] ? `${out[out.length - 1]} ${word}` : word;
    if (ctx.measureText(longer).width <= width || !out[out.length - 1]) out[out.length - 1] = longer;
    else out.push(word);
  }
  return out;
}

/** Letters with a thick lower edge, like the buttons of the app */
function block(ctx: Ctx, text: string, x: number, y: number, depth: number, face: string, side: string) {
  ctx.fillStyle = side;
  for (let i = depth; i > 0; i -= 2) ctx.fillText(text, x, y + i);
  ctx.fillStyle = face;
  ctx.fillText(text, x, y);
}

function sky(ctx: Ctx, look: Look) {
  const c = LOOKS[look];
  const fill = ctx.createLinearGradient(0, 0, 0, STORY.h);
  c.sky.forEach((color, i) => fill.addColorStop([0, 0.55, 1][i], color));
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, STORY.w, STORY.h);
  if (isFestive()) lights(ctx, c.wire);
  if (look === "volt") {
    // Dots of a printed comic, growing towards the corner
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = "#D3F28E";
    for (let row = 0; row < 22; row++) {
      for (let col = 0; col < 26; col++) {
        const x = STORY.w - col * 44 - (row % 2) * 22;
        const y = row * 38;
        const r = 15 - Math.hypot(STORY.w - x, y) / 62;
        if (r > 1.5) ctx.fill(new Path2D(`M${x - r} ${y} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0`));
      }
    }
    ctx.globalCompositeOperation = "source-over";
    return;
  }
  ctx.fillStyle = "#fff";
  for (let i = 0; i < 90; i++) {
    ctx.globalAlpha = 0.25 + spot(i, 3) * 0.7;
    ctx.beginPath();
    ctx.arc(spot(i, 1) * STORY.w, spot(i, 2) * (look === "night" ? 1300 : 620), 1.5 + spot(i, 4) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

const LAMPS = ["#FF5266", "#FFC83D", "#3DD9FF", "#7CFFA8", "#FF8AD0"];
/** Coloured lights over the street, around New Year */
function lights(ctx: Ctx, wire: string) {
  const bow = STORY.w / 2;
  for (const from of [0, 1]) {
    ctx.beginPath();
    ctx.moveTo(from * bow, -14);
    ctx.quadraticCurveTo(from * bow + bow / 2, 196, (from + 1) * bow, -14);
    ctx.lineWidth = 6;
    ctx.strokeStyle = wire;
    ctx.stroke();
    for (let i = 1; i <= 5; i++) {
      const t = i / 6;
      const lamp = LAMPS[(i + from * 2) % LAMPS.length];
      ctx.save();
      ctx.translate((from + t) * bow, 2 * t * (1 - t) * 196 - 14 * ((1 - t) ** 2 + t ** 2));
      ctx.scale(3.4, 3.4);
      ctx.fillStyle = lamp;
      ctx.globalAlpha = 0.24;
      ctx.fill(new Path2D("M-11 9 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0"));
      ctx.globalAlpha = 1;
      const bulb = new Path2D("M0 15 C-6.500 10.500 -5.500 3 0 3 C5.500 3 6.500 10.500 0 15 Z");
      ctx.lineWidth = 2.6;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#0B0A16";
      ctx.stroke(bulb);
      ctx.fill(bulb);
      ctx.fillStyle = wire;
      ctx.fillRect(-2.4, -1, 4.8, 5);
      ctx.restore();
    }
  }
}

/** The city, the name of the game and where to find it. `top` is where the street begins. */
async function ground(ctx: Ctx, look: Look, art: HTMLElement, top: number) {
  const c = LOOKS[look];
  const city = await pictureOf(art.querySelector<SVGSVGElement>("[data-art=city] svg")!, [0, 216, 400, 204], STORY.w);
  ctx.drawImage(city, 0, top - ((384 - 216) * STORY.w) / 400);
  ctx.fillStyle = c.city.near;
  ctx.fillRect(0, top, STORY.w, STORY.h - top);
  ctx.textAlign = "left";
  ctx.fillStyle = c.foot;
  ctx.font = big(58);
  ctx.fillText("SIDEQUEST", EDGE, STORY.h - 96);
  ctx.textAlign = "right";
  ctx.font = plain(36);
  ctx.fillText(SITE, STORY.w - EDGE, STORY.h - 98);
  ctx.textAlign = "left";
}

async function start(words: string): Promise<{ canvas: HTMLCanvasElement; ctx: Ctx }> {
  // The letters have to be there first, or the canvas uses another font
  await Promise.all([document.fonts.load(big(60), words), document.fonts.load(plain(40), words), document.fonts.load(plain(40, 700), words)]);
  const canvas = document.createElement("canvas");
  canvas.width = STORY.w;
  canvas.height = STORY.h;
  return { canvas, ctx: canvas.getContext("2d")! };
}

/** A week: how long the phones lay still, and what became of the boss. `art` holds the drawings. */
export async function drawWeek(art: HTMLElement, look: Look, title: string, recap: WeekRecap, alone: boolean): Promise<HTMLCanvasElement> {
  const c = LOOKS[look];
  const time = timeWords(recap.minutes);
  const { canvas, ctx } = await start(`${title} ${time.value} ${time.unit} ${recap.boss.name} ${recap.boss.says} Бид нийлээд утасгүй quest хүн хийлээ ЯЛАГДЛАА SIDEQUEST ${SITE} 0123456789.`);
  sky(ctx, look);

  ctx.fillStyle = c.disc;
  ctx.beginPath();
  ctx.arc(742, 760, 356, 0, Math.PI * 2);
  ctx.fill();
  await ground(ctx, look, art, 1350);

  // The name of the team, and the days
  const name = lines(ctx, title, 92, STORY.w - 2 * EDGE);
  const size = Math.min(...name.map((l) => fit(ctx, l, name.length > 1 ? 80 : 92, STORY.w - 2 * EDGE)));
  ctx.font = big(size);
  ctx.fillStyle = c.ink;
  name.forEach((l, i) => ctx.fillText(l, EDGE, 250 + i * size * 1.06));
  const under = 250 + (name.length - 1) * size * 1.06;
  ctx.font = plain(42);
  ctx.fillStyle = c.soft;
  ctx.fillText(weekDays(recap.week), EDGE, under + 66);

  const boss = await pictureOf(art.querySelector<SVGSVGElement>("[data-art=boss] svg")!, [-60, -50, 360, 420], 1130, look === "night" ? undefined : "[fill^='url(#aura']");
  ctx.drawImage(boss, 700 - 565, recap.boss.beaten ? 176 : 246);
  ctx.save();
  if (recap.boss.beaten) {
    // A stamp across the corner
    ctx.translate(800, 478);
    ctx.rotate(0.19);
    const small = fit(ctx, recap.boss.name, 52, 380);
    ctx.font = big(76);
    const w = ctx.measureText("ЯЛАГДЛАА").width + 72;
    ctx.fillStyle = "#FF3D8B";
    ctx.beginPath();
    ctx.roundRect(-w / 2, -92, w, 184, 26);
    ctx.fill();
    ctx.lineWidth = 9;
    ctx.strokeStyle = "#22000E";
    ctx.stroke();
    ctx.fillStyle = "#22000E";
    ctx.textAlign = "center";
    ctx.fillText("ЯЛАГДЛАА", 0, 64);
    ctx.font = big(small);
    ctx.fillText(recap.boss.name, 0, -26);
  } else {
    ctx.font = plain(42, 700);
    const says = wrap(ctx, recap.boss.says, 400);
    const w = Math.max(...says.map((l) => ctx.measureText(l).width)) + 76;
    const h = says.length * 54 + 54;
    ctx.translate(STORY.w - EDGE + 24 - w, 488 - h);
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, 38);
    ctx.fill();
    ctx.fill(new Path2D(`M${w * 0.32} ${h - 4} L${w * 0.24} ${h + 58} L${w * 0.56} ${h - 4} Z`));
    ctx.fillStyle = "#16131F";
    says.forEach((l, i) => ctx.fillText(l, 38, 68 + i * 54));
  }
  ctx.restore();

  // The number stands in front of the boss
  ctx.font = big(118);
  const beside = Math.max(ctx.measureText(time.unit).width, ((ctx.font = big(84)), ctx.measureText("утасгүй").width));
  const tall = fit(ctx, time.value, 470, STORY.w - 2 * EDGE - beside - 34);
  const base = 1262;
  ctx.font = big(tall);
  ctx.lineJoin = "round";
  ctx.lineWidth = 34;
  ctx.strokeStyle = c.line;
  const x = EDGE - tall * 0.04;
  const wide = ctx.measureText(time.value).width;
  for (const down of [26, 0]) ctx.strokeText(time.value, x, base + down);
  block(ctx, time.value, x, base, 26, c.number, c.depth);
  const right = x + wide + 34;
  ctx.lineWidth = 26;
  for (const paint of ["stroke", "fill"] as const) {
    ctx.fillStyle = c.ink;
    ctx.font = big(118);
    ctx[`${paint}Text`](time.unit, right, base - 92);
    ctx.font = big(84);
    ctx[`${paint}Text`]("утасгүй", right, base);
  }

  ctx.font = plain(50, 700);
  ctx.fillStyle = c.ink;
  // One person did it alone, for a team too
  const together = !alone && recap.people > 1;
  if (together) ctx.fillText("Бид нийлээд", EDGE, base - tall * 0.71 - 52);
  ctx.fillStyle = c.foot;
  ctx.fillText(together ? `${recap.quests} quest, ${recap.people} хүн` : `${recap.quests} quest хийлээ`, EDGE, 1450);

  // One token for each pillar
  const step = (STORY.w - 2 * EDGE - 128) / (PILLARS.length - 1);
  for (const [i, pillar] of PILLARS.entries()) {
    const count = recap.pillars[pillar] ?? 0;
    const left = EDGE + i * step;
    const top = 1500;
    ctx.globalAlpha = count ? 1 : 0.32;
    ctx.beginPath();
    ctx.roundRect(left, top, 128, 128, 38);
    ctx.fillStyle = PILLAR_COLOR[pillar];
    ctx.fill();
    const icon = await pictureOf(art.querySelector<SVGSVGElement>(`[data-art=${pillar}] svg`)!, [0, 0, 24, 24], 76);
    ctx.drawImage(icon, left + 26, top + 26);
    if (count > 1) {
      ctx.font = big(40);
      ctx.textAlign = "center";
      const w = Math.max(58, ctx.measureText(String(count)).width + 30);
      ctx.beginPath();
      ctx.roundRect(left + 128 - w + 14, top - 18, w, 58, 29);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.fillStyle = "#14101F";
      ctx.fillText(String(count), left + 142 - w / 2, top + 26);
      ctx.textAlign = "left";
    }
    ctx.globalAlpha = 1;
  }
  return canvas;
}

/** How many photos hang on each wire */
const WIRES: Record<number, number[]> = { 1: [1], 2: [1, 1], 3: [1, 2], 4: [2, 2], 5: [2, 1, 2], 6: [2, 2, 2], 7: [2, 3, 2], 8: [3, 2, 3], 9: [3, 3, 3] };
export const MAX_PHOTOS = 9;

/** A month: the owner's photos on wires over the city. A photo that does not load leaves its place to the next one. */
export async function drawMonth(art: HTMLElement, look: Look, month: string, photos: { url: string; title: string }[], quests: number, minutes: number): Promise<HTMLCanvasElement> {
  const c = LOOKS[look];
  const time = timeWords(minutes);
  const title = monthName(month);
  const { canvas, ctx } = await start(`${title} ${photos.map((p) => p.title).join(" ")} ${quests} quest, ${time.value} ${time.unit} утасгүй SIDEQUEST ${SITE}`);
  const loaded = (await Promise.all(photos.slice(0, MAX_PHOTOS).map(async (p) => ({ ...p, img: await load(p.url).catch(() => null) })))).filter((p) => p.img);
  sky(ctx, look);
  await ground(ctx, look, art, STORY.h - 200);

  ctx.font = big(168);
  block(ctx, title, EDGE - 6, 300, 16, c.number, c.depth);
  ctx.font = plain(48, 700);
  ctx.fillStyle = c.ink;
  ctx.fillText(`${quests} quest, ${time.value} ${time.unit} утасгүй`, EDGE, 392);

  const rows = WIRES[loaded.length] ?? [];
  const top = 470;
  const space = (1660 - top) / Math.max(rows.length, 1);
  let next = 0;
  rows.forEach((count, row) => {
    const y = top + row * space;
    const sag = 58;
    ctx.strokeStyle = c.wire;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-20, y);
    ctx.quadraticCurveTo(STORY.w / 2, y + sag * 2, STORY.w + 20, y);
    ctx.stroke();
    const card = Math.min([0, 620, 440, 316][count], (space - 62) / 1.17);
    for (let i = 0; i < count; i++, next++) {
      const { img, title: words } = loaded[next];
      const cx = count === 1 ? STORY.w / 2 + (row % 2 ? 90 : -60) : EDGE * 0.6 + card / 2 + (i * (STORY.w - EDGE * 1.2 - card)) / (count - 1);
      const t = (cx + 20) / (STORY.w + 40);
      ctx.save();
      ctx.translate(cx, y + 4 * sag * t * (1 - t) - 12);
      ctx.rotate((spot(next, 21) - 0.5) * 0.13);
      const pad = card * 0.055;
      ctx.shadowColor = "rgba(0,0,0,.4)";
      ctx.shadowBlur = 34;
      ctx.shadowOffsetY = 16;
      ctx.fillStyle = "#FBF8EF";
      ctx.beginPath();
      ctx.roundRect(-card / 2, 0, card, card * 1.17, 10);
      ctx.fill();
      ctx.shadowColor = "transparent";
      const s = card - 2 * pad;
      // The middle square of the photo
      const cut = Math.min(img!.naturalWidth, img!.naturalHeight);
      ctx.drawImage(img!, (img!.naturalWidth - cut) / 2, (img!.naturalHeight - cut) / 2, cut, cut, -s / 2, pad, s, s);
      ctx.fillStyle = "#221C33";
      ctx.textAlign = "center";
      let size = Math.round(card * 0.07);
      ctx.font = plain(size, 700);
      while (size > 15 && ctx.measureText(words).width > s) ctx.font = plain((size -= 1), 700);
      ctx.fillText(words, 0, s + pad + card * 0.095, s);
      ctx.textAlign = "left";
      // A wooden peg
      ctx.fillStyle = "#D9A441";
      ctx.strokeStyle = "#4A2B1B";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-13, -26, 26, 62, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#4A2B1B";
      ctx.fillRect(-13, 2, 26, 6);
      ctx.restore();
    }
  });
  return canvas;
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
