import { SITE, big, block, lines, pictureOf, plain, start, type Ctx } from "@/lib/canvas";
import { FALLS } from "@/lib/holiday-shapes";
import { paintIce, paintShape } from "@/lib/holiday-sky";
import type { Holiday } from "@/lib/holidays";

// The greeting card of a holiday, painted in the browser. What somebody writes on it never goes to the server.

export interface Greeting {
  holiday: Holiday;
  to: string;
  from: string;
  words: string;
}

export const GREETING = { w: 1080, h: 1440 } as const;
/** The part of the string that fits over the card: three bows */
export const STRING_BOX = [-120, -8, 480, 48] as const;
const FRIEND_BOX = [-2, -16, 124, 150] as const;
const EDGE = 66;
const INNER = GREETING.w - 2 * EDGE;
const PAD = 54;
const INK = "#1B1230";
/** Where the friend stands, and where its speech bubble ends */
const GROUND = 1322;
const SAID = 768;
/** The string hangs down to here */
const HANGS_TO = 92;

/** Places for the things in the air: middle, size and turn. None of them lies under words. */
const AIR = [
  [58, 172, 72, -18], [1024, 160, 78, 20], [596, 1010, 104, -14], [790, 936, 84, 18], [962, 1030, 118, 24],
  [712, 1144, 80, -30], [874, 1190, 92, 10], [1018, 900, 66, -16], [540, 1180, 62, 22], [36, 930, 70, 26],
] as const;
const spot = (i: number, k: number) => ((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1 + 1) % 1;

/** Lines no wider than `width`, also when somebody writes without spaces */
function paragraph(ctx: Ctx, text: string, width: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (line && ctx.measureText(`${line} ${word}`).width <= width) {
      line += ` ${word}`;
      continue;
    }
    if (line) out.push(line);
    line = "";
    for (const letter of word) {
      if (line && ctx.measureText(line + letter).width > width) {
        out.push(line);
        line = "";
      }
      line += letter;
    }
  }
  return line ? [...out, line] : out;
}

/** The largest letters with which the words need only a few lines, and lines of about the same length */
function sized(ctx: Ctx, text: string, width: number): { size: number; rows: string[] } {
  const steps = [[60, 2], [54, 3], [48, 4], [42, 99]] as const;
  const [size] = steps.find(([size, most]) => {
    ctx.font = plain(size, 700);
    return paragraph(ctx, text, width).length <= most;
  })!;
  const most = paragraph(ctx, text, width).length;
  let narrow = width;
  while (narrow > width / 2 && paragraph(ctx, text, narrow - 16).length === most) narrow -= 16;
  return { size, rows: paragraph(ctx, text, narrow) };
}

function air(ctx: Ctx, { id }: Holiday) {
  if (id === "newyear") {
    ctx.fillStyle = "#fff";
    for (let i = 0; i < 90; i++) {
      ctx.globalAlpha = 0.25 + spot(i, 3) * 0.7;
      ctx.beginPath();
      ctx.arc(spot(i, 1) * GREETING.w, spot(i, 2) * GREETING.h, 3 + spot(i, 4) * 8, 0, 7);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 0.9;
  AIR.forEach(([x, y, size, turn], i) => {
    // The number of the year stands there
    if (id === "newyear" && y > 1060) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((turn * Math.PI) / 180);
    if (id === "newyear") paintIce(ctx, size * 0.42, "#DDEBFF");
    else {
      const { shape, size: own = 1 } = FALLS[id][i % FALLS[id].length];
      paintShape(ctx, shape, (size * Math.min(own, 1.15)) / 24);
    }
    ctx.restore();
  });
  ctx.globalAlpha = 1;
}

function hill(ctx: Ctx, d: string, fill: string, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(0, GREETING.h - 330);
  ctx.scale(GREETING.w / 400, 330 / 60);
  ctx.fillStyle = fill;
  ctx.fill(new Path2D(d));
  ctx.restore();
}

/** What the friend says: for whom, the words, and from whom. Gives back where the bubble begins. */
function bubble(ctx: Ctx, { to, from, words }: Greeting): number {
  const { size, rows } = sized(ctx, words, INNER - 2 * PAD);
  const row = size * 1.28;
  const head = to ? 76 : 0;
  const foot = from ? 78 : 0;
  const height = PAD + head + rows.length * row + foot + PAD - 14;
  const top = SAID - height;

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.35)";
  ctx.shadowBlur = 46;
  ctx.shadowOffsetY = 20;
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.roundRect(EDGE, top, INNER, height, 58);
  // The tail goes down to the friend, in the same direction as the edge, or the two would cut a hole into each other
  ctx.moveTo(330, SAID - 6);
  ctx.lineTo(440, SAID - 6);
  ctx.quadraticCurveTo(420, SAID + 44, 338, SAID + 66);
  ctx.quadraticCurveTo(364, SAID + 36, 330, SAID - 6);
  ctx.fill();
  ctx.restore();

  const named = (label: string, name: string, y: number, right: boolean) => {
    ctx.font = plain(36, 600);
    const lead = ctx.measureText(`${label} `).width;
    ctx.font = plain(44, 700);
    const x = right ? GREETING.w - EDGE - PAD - lead - ctx.measureText(name).width : EDGE + PAD;
    ctx.fillStyle = INK;
    ctx.fillText(name, x + lead, y);
    ctx.font = plain(36, 600);
    ctx.fillStyle = "#6A6480";
    ctx.fillText(label, x, y);
  };
  let y = top + PAD + 32;
  ctx.textAlign = "left";
  if (to) {
    named("Хэнд:", to, y, false);
    y += head;
  }
  ctx.fillStyle = INK;
  ctx.font = plain(size, 700);
  y += size * 0.3;
  for (const text of rows) {
    ctx.fillText(text, EDGE + PAD, y);
    y += row;
  }
  if (from) named("Хэнээс:", from, SAID - PAD + 6, true);
  return top;
}

/** The wish between the string and the bubble, on one line or two, whichever gives larger letters */
function title(ctx: Ctx, { wish, sky }: Holiday, end: number) {
  const across = INNER - 96;
  const room = end - HANGS_TO - 58;
  const [size, rows] = [[wish], lines(ctx, wish, 104, INNER / 2)]
    .map((rows): [number, string[]] => {
      ctx.font = big(100);
      const wide = Math.max(...rows.map((text) => ctx.measureText(text).width));
      return [Math.floor(Math.min(104, (100 * across) / wide, room / (0.74 + (rows.length - 1) * 1.08))), rows];
    })
    .reduce((a, b) => (b[0] > a[0] * 1.1 ? b : a));
  ctx.font = big(size);
  ctx.textAlign = "center";
  // Capital letters are 0.72 of the size high
  const first = (HANGS_TO + end) / 2 + size * 0.36 - ((rows.length - 1) * size * 1.08) / 2;
  rows.forEach((text, i) => block(ctx, text, GREETING.w / 2, first + i * size * 1.08, 12, "#fff", sky[1]));
}

/** `art` holds the friend and the string as drawings of the page. `year` stands on the card of the New Year. */
export async function drawGreeting(art: HTMLElement, greeting: Greeting, year: number): Promise<HTMLCanvasElement> {
  const { holiday, to, from, words } = greeting;
  const { w, h } = GREETING;
  const snow = holiday.id === "newyear";
  const { canvas, ctx } = await start(`${holiday.wish} ${to} ${from} ${words} Хэнд: Хэнээс: ${SITE} 0123456789`, w, h);
  const svg = (name: string) => art.querySelector<SVGSVGElement>(`svg[data-art="${name}"]`)!;
  const [friend, string] = await Promise.all([pictureOf(svg("friend"), FRIEND_BOX, 440), pictureOf(svg("string"), STRING_BOX, w)]);

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, holiday.sky[0]);
  sky.addColorStop(0.9, holiday.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  air(ctx, holiday);
  hill(ctx, "M0 24C60 8 130 12 200 24C270 38 340 22 400 14V60H0Z", snow ? "#A9C8F0" : holiday.sky[0], snow ? 1 : 0.5);
  if (snow) {
    ctx.textAlign = "center";
    ctx.font = big(190);
    block(ctx, String(year), 758, 1272, 20, "#FFD23D", "#A35B00");
  }
  hill(ctx, "M0 36C70 22 150 26 230 36C300 44 350 38 400 31V60H0Z", snow ? "#F4F9FF" : holiday.sky[0]);
  ctx.drawImage(string, 0, -6);
  // The friend stands on the ground, a little to the left
  ctx.drawImage(friend, 52, GROUND - friend.height * 0.947);
  title(ctx, holiday, bubble(ctx, greeting));

  ctx.font = plain(30, 700);
  ctx.textAlign = "right";
  ctx.fillStyle = snow ? "#3B5E8F" : "rgba(255,255,255,.9)";
  ctx.fillText(SITE, w - EDGE, h - 40);
  return canvas;
}
