import { SITE, big, fit, pictureOf, plain, start, wrap, type Ctx } from "@/lib/canvas";
import { CERT_TEXT, certDay, hoursOf, type CertLang, type CertificateInfo } from "@/lib/certificate-rules";
import { PILLARS, type Pillar } from "@/lib/pillars";

// The paper itself: ivory, violet and gold ink, a border of angular spirals like the Mongolian "alkhan khee"
// and the endless knot "ulzii" in the corners. It has to look right on a school's printer and in a frame.

/** A4 lying down, 200 dots to the inch */
export const CERT = { w: 2339, h: 1654 };
const MID = CERT.w / 2;
const INK = "#1B1230";
const VIOLET = "#3B2A86";
const GOLD = "#C98A10";
const PAPER = "#FFFDF4";
/** Where the thin gold line runs */
const EDGE = 143;
/** Darker than on the screen, so that they stay visible on paper */
const TINT: Record<Pillar, string> = { MOVE: "#5E8A00", CREATE: "#D41C68", CONNECT: "#1F6FD0", KIND: "#C27A00", EXPLORE: "#6B45D8" };

/** Fine curves behind the words, like on money: a copy machine blurs them */
function rosette(ctx: Ctx, x: number, y: number) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(EDGE, EDGE, CERT.w - 2 * EDGE, CERT.h - 2 * EDGE);
  ctx.clip();
  ctx.lineWidth = 1.6;
  for (let ring = 0; ring < 26; ring++) {
    ctx.strokeStyle = ring % 2 ? "rgba(107,69,216,.13)" : "rgba(201,138,16,.17)";
    ctx.beginPath();
    for (let i = 0; i <= 720; i++) {
      const a = (i / 720) * Math.PI * 2;
      const r = 150 + ring * 17 + (26 + ring * 2.4) * Math.sin(a * 12 + ring * 0.42);
      ctx[i ? "lineTo" : "moveTo"](x + r * 1.75 * Math.cos(a), y + r * Math.sin(a));
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** The endless knot: three lines this way, three that way, one cord without an end. `r` is half its width. */
function knot(ctx: Ctx, x: number, y: number, r: number, cord = GOLD) {
  const u = r / 2.75;
  const line = (width: number, color: string, draw: () => void) => {
    ctx.lineWidth = width * u;
    ctx.strokeStyle = color;
    ctx.beginPath();
    draw();
    ctx.stroke();
  };
  const both = (draw: () => void) => {
    line(0.62, INK, draw);
    line(0.36, cord, draw);
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.lineJoin = "round";
  ctx.lineCap = "butt";
  both(() => {
    const end = 1.55 * u;
    for (const i of [-1, 0, 1]) {
      ctx.moveTo(i * u, -end);
      ctx.lineTo(i * u, end);
      ctx.moveTo(-end, i * u);
      ctx.lineTo(end, i * u);
    }
    // Where two neighbours turn into each other
    ctx.moveTo(0, -end);
    ctx.arc(u / 2, -end, u / 2, Math.PI, 0);
    ctx.moveTo(0, end);
    ctx.arc(-u / 2, end, u / 2, 0, Math.PI);
    ctx.moveTo(end, 0);
    ctx.arc(end, -u / 2, u / 2, Math.PI / 2, -Math.PI / 2, true);
    ctx.moveTo(-end, 0);
    ctx.arc(-end, u / 2, u / 2, -Math.PI / 2, Math.PI / 2, true);
    // The two corners left over
    for (const way of [-1, 1]) {
      ctx.moveTo(way * u, way * end);
      ctx.bezierCurveTo(way * u, way * 2.5 * u, way * 2.5 * u, way * u, way * end, way * u);
    }
  });
  // Over and under, in turns
  for (const i of [-1, 0, 1]) {
    for (const k of [-1, 0, 1]) {
      const along = (i + k) % 2 === 0;
      both(() => {
        ctx.moveTo(i * u - (along ? 0.42 * u : 0), k * u - (along ? 0 : 0.42 * u));
        ctx.lineTo(i * u + (along ? 0.42 * u : 0), k * u + (along ? 0 : 0.42 * u));
      });
    }
  }
  ctx.restore();
}

/** Angular spirals along one side, which turn away from its middle */
function spirals(ctx: Ctx, x: number, y: number, length: number, turn: number) {
  const cell = 7.4;
  // As many as fit, then moved apart until the side is full
  const count = Math.floor(length / 130) * 2;
  const step = length / count;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.lineWidth = cell;
  ctx.strokeStyle = VIOLET;
  ctx.lineCap = "square";
  ctx.lineJoin = "miter";
  for (let i = 0; i < count; i++) {
    const way = i < count / 2 ? 1 : -1;
    const at = (i + 0.5 - count / 2) * step;
    ctx.beginPath();
    [[-3, 3], [-3, -3], [3, -3], [3, 2], [-1, 2], [-1, -0.6], [1, -0.6]].forEach(([px, py], n) => ctx[n ? "lineTo" : "moveTo"](at + way * px * cell, py * cell));
    ctx.stroke();
  }
  ctx.restore();
}

function frame(ctx: Ctx) {
  const outer = 50;
  const band = 78;
  const middle = outer + band / 2;
  const box = (inset: number, width: number, color: string) => {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.strokeRect(inset, inset, CERT.w - 2 * inset, CERT.h - 2 * inset);
  };
  box(outer, 7, VIOLET);
  box(outer + band, 7, VIOLET);
  box(EDGE, 2.5, GOLD);
  const corner = 128;
  spirals(ctx, MID, middle, CERT.w - 2 * (outer + corner), 0);
  spirals(ctx, MID, CERT.h - middle, CERT.w - 2 * (outer + corner), Math.PI);
  spirals(ctx, middle, CERT.h / 2, CERT.h - 2 * (outer + corner), -Math.PI / 2);
  spirals(ctx, CERT.w - middle, CERT.h / 2, CERT.h - 2 * (outer + corner), Math.PI / 2);
  for (const x of [outer + 48, CERT.w - outer - 48]) {
    for (const y of [outer + 48, CERT.h - outer - 48]) {
      ctx.fillStyle = PAPER;
      ctx.fillRect(x - 62, y - 62, 124, 124);
      ctx.lineWidth = 7;
      ctx.strokeStyle = VIOLET;
      ctx.strokeRect(x - 62, y - 62, 124, 124);
      knot(ctx, x, y, 52);
    }
  }
}

/** A gold medal with the knot on it and a blue khadag under it */
function seal(ctx: Ctx, x: number, y: number, r: number) {
  ctx.lineJoin = "round";
  for (const way of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + way * r * 0.12, y + r * 0.4);
    ctx.lineTo(x + way * r * 0.3, y + r * 1.72);
    ctx.lineTo(x + way * r * 0.56, y + r * 1.48);
    ctx.lineTo(x + way * r * 0.88, y + r * 1.58);
    ctx.lineTo(x + way * r * 0.74, y + r * 0.3);
    ctx.closePath();
    ctx.fillStyle = way < 0 ? "#2F7BE8" : "#1F63C8";
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  ctx.beginPath();
  for (let i = 0; i <= 360; i++) {
    const a = (i / 360) * Math.PI * 2;
    const at = r * (1 + 0.045 * Math.cos(a * 24));
    ctx[i ? "lineTo" : "moveTo"](x + at * Math.cos(a), y + at * Math.sin(a));
  }
  const shine = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  shine.addColorStop(0, "#FFF1B8");
  shine.addColorStop(0.5, "#FFC83D");
  shine.addColorStop(1, "#D98E12");
  ctx.fillStyle = shine;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.8, 0, Math.PI * 2);
  ctx.fillStyle = "#FFE9A6";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#8A5200";
  ctx.stroke();
  knot(ctx, x, y, r * 0.66, "#4B3BC0");
}

/** `art` holds the QR code and the icons of the directions as drawings. An example has no code, and says across the paper what it is. */
export async function drawCertificate(art: HTMLElement, cert: CertificateInfo, lang: CertLang, example?: string): Promise<HTMLCanvasElement> {
  const t = CERT_TEXT[lang];
  const names = Object.values(t.pillars).join(" ");
  const small = t.small(cert);
  const { canvas, ctx } = await start(`${t.title} ${cert.name} ${t.did(cert)} ${small} ${names} ${t.season(cert.season)} ${t.numbers.join(" ")} ${t.made("")} ${t.check} SIDEQUEST ${SITE} ${cert.code} ${example ?? ""} 0123456789.,-`, CERT.w, CERT.h);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, CERT.w, CERT.h);
  rosette(ctx, MID, 760);
  frame(ctx);

  ctx.textAlign = "center";
  const write = (text: string, y: number, font: string, color = INK, x = MID) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  };
  write("SIDEQUEST", 258, big(50), VIOLET);
  // A marker went over the title before it was dry
  ctx.font = big(158);
  const wide = ctx.measureText(t.title).width;
  ctx.save();
  ctx.translate(MID, 386);
  ctx.rotate(-0.012);
  ctx.fillStyle = "#C8FF3D";
  ctx.fillRect(-wide / 2 - 44, -34, wide + 88, 62);
  ctx.restore();
  write(t.title, 420, big(158));
  const [from, to] = [certDay(cert.firstAt, lang), certDay(cert.lastAt, lang)];
  write(`${t.season(cert.season)}, ${from === to ? from : `${from} - ${to}`}`, 506, plain(40, 700), VIOLET);

  write(cert.name, 668, big(fit(ctx, cert.name, 132, 1700)), VIOLET);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(MID - 640, 722);
  ctx.lineTo(MID - 46, 722);
  ctx.moveTo(MID + 46, 722);
  ctx.lineTo(MID + 640, 722);
  ctx.stroke();
  knot(ctx, MID, 722, 30);

  ctx.font = plain(44);
  wrap(ctx, t.did(cert), 1420).forEach((line, i) => write(line, 812 + i * 62, plain(44)));

  const done = PILLARS.filter((p) => cert.pillars[p]);
  if (done.length > 0) {
    for (const [i, pillar] of done.entries()) {
      const x = MID + (i - (done.length - 1) / 2) * 366;
      ctx.beginPath();
      ctx.arc(x, 1002, 50, 0, Math.PI * 2);
      ctx.fillStyle = TINT[pillar];
      ctx.fill();
      ctx.drawImage(await pictureOf(art.querySelector<SVGSVGElement>(`[data-art=${pillar}] svg`)!, [0, 0, 24, 24], 58), x - 29, 973);
      write(t.pillars[pillar], 1104, big(38), INK, x);
      const [quests, minutes] = cert.pillars[pillar]!;
      write(t.count(quests, minutes), 1148, plain(29), INK, x);
    }
  } else {
    [String(cert.quests), hoursOf(cert.minutes), String(cert.days)].forEach((value, i) => {
      const x = MID + (i - 1) * 470;
      write(value, 1068, big(120), INK, x);
      write(t.numbers[i], 1124, plain(34), INK, x);
    });
  }

  seal(ctx, 372, 1300, 98);
  const qr = art.querySelector<SVGSVGElement>("[data-art=qr] svg")!;
  const modules = qr.viewBox.baseVal.width;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(await pictureOf(qr, [0, 0, modules, modules], 236), 1854, 1200);
  ctx.imageSmoothingEnabled = true;
  if (!example) write(t.check, 1470, plain(25, 700), INK, 1972);
  write(t.made(certDay(cert.createdAt, lang)), 1272, plain(38, 700));
  ctx.font = plain(26);
  wrap(ctx, small, 1130).forEach((line, i) => write(line, 1324 + i * 37, plain(26)));
  write(example ? SITE : `${SITE}/certificate/${cert.code}`, 1470, plain(27, 700));
  if (example) {
    ctx.save();
    ctx.translate(MID, CERT.h / 2);
    ctx.rotate(-0.42);
    ctx.globalAlpha = 0.16;
    write(example, 150, big(fit(ctx, example, 440, 1700)), "#D41C68", 0);
    ctx.restore();
  }
  return canvas;
}
