import { SITE, big, fit, lines, pictureOf, plain, start, wrap, type Ctx } from "@/lib/canvas";
import { CONTACT_EMAIL, PARENT_CONSENT } from "@/lib/legal";

// Two sheets that a teacher prints: a poster for the classroom door and a letter for the parents. White paper
// and mostly black ink, because most schools have a black-and-white printer.

/** A4 with 200 dots to the inch */
export const A4 = { w: 1654, h: 2339 };
const INK = "#14101F";
const VOLT = "#C8FF3D";
const MID = A4.w / 2;

const SAYS = ["Битгий", "уншуулаарай!"];
const STEPS = ["Утасныхаа камераар уншуул", PARENT_CONSENT.on ? "Бүртгүүл. 18 хүрээгүй бол эцэг эхийн имэйл хэрэгтэй" : "Нэр, төрсөн өдрөө бичээд бүртгүүл", "Өдөр бүр нэг quest хийж, боссыг ангиараа унагаа"];

export interface ClassSheet {
  name: string;
  school: string;
  code: string;
}

function paper(ctx: Ctx) {
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, A4.w, A4.h);
  ctx.fillStyle = INK;
}

/** The game on the left and the school on the right */
function head(ctx: Ctx, school: string) {
  ctx.textAlign = "left";
  ctx.font = big(58);
  ctx.fillText("SIDEQUEST", 110, 168);
  ctx.textAlign = "right";
  let size = 42;
  ctx.font = plain(size);
  while (size > 24 && ctx.measureText(school).width > 960) ctx.font = plain((size -= 2));
  ctx.fillText(school, A4.w - 110, 166);
}

/** The monster looks over the code and asks not to be scanned. `art` holds the drawings. */
export async function drawPoster(art: HTMLElement, { name, school, code }: ClassSheet): Promise<HTMLCanvasElement> {
  const { canvas, ctx } = await start(`${name} ${school} ${code} ${SAYS.join(" ")} ${STEPS.join(" ")} Утсаа тавь. Боссыг хамтдаа ял. Үнэгүй. Ангид чат, байршил байхгүй. SIDEQUEST ${SITE} 123`, A4.w, A4.h);
  paper(ctx);
  head(ctx, school);

  ctx.textAlign = "center";
  const title = lines(ctx, name, 280, 1434);
  const size = Math.min(...title.map((l) => fit(ctx, l, title.length > 1 ? 150 : 280, 1434)));
  ctx.font = big(size);
  // Capitals are about 0.7 of the letter size, and the middle of the name stays where it is
  const first = 390 + size * 0.35 - ((title.length - 1) * size * 1.02) / 2;
  title.forEach((l, i) => ctx.fillText(l, MID, first + i * size * 1.02));

  // A marker line across the whole sheet
  ctx.save();
  ctx.translate(MID, 616);
  ctx.rotate(-0.022);
  ctx.fillStyle = VOLT;
  ctx.fillRect(-MID - 40, -66, A4.w + 80, 118);
  ctx.fillStyle = INK;
  ctx.font = big(70);
  ctx.fillText("Утсаа тавь. Боссыг хамтдаа ял.", 0, 20);
  ctx.restore();

  const boss = await pictureOf(art.querySelector<SVGSVGElement>("[data-art=boss] svg")!, [-60, -50, 360, 420], 760, "[fill^='url(#aura']");
  ctx.drawImage(boss, MID - 380 - 70, 640);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(1052, 742, 440, 186, 44);
  ctx.fill();
  // On its own: in one path with the bubble the part where both meet would stay white
  ctx.beginPath();
  ctx.moveTo(1096, 890);
  ctx.lineTo(1016, 966);
  ctx.lineTo(1170, 910);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = plain(54, 700);
  SAYS.forEach((l, i) => ctx.fillText(l, 1272, 820 + i * 62));

  const card = 840;
  const top = 1010;
  ctx.beginPath();
  ctx.roundRect(MID - card / 2, top, card, card, 64);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.lineWidth = 18;
  ctx.strokeStyle = INK;
  ctx.stroke();
  const qr = art.querySelector<SVGSVGElement>("[data-art=qr] svg")!;
  const modules = qr.viewBox.baseVal.width;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(await pictureOf(qr, [0, 0, modules, modules], card - 60), MID - card / 2 + 30, top + 30);

  // Who has no camera types the letters in
  ctx.fillStyle = INK;
  ctx.font = big(84);
  [...code].forEach((letter, i) => ctx.fillText(letter, MID + (i - 2.5) * 86, 1956));
  ctx.font = plain(36);
  ctx.fillText(`${SITE}/join/${code}`, MID, 2014);

  STEPS.forEach((step, i) => {
    const x = MID + (i - 1) * 478;
    ctx.beginPath();
    ctx.arc(x, 2090, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = big(44);
    ctx.fillText(String(i + 1), x, 2106);
    ctx.fillStyle = INK;
    ctx.font = plain(35, 700);
    wrap(ctx, step, 420).forEach((l, k) => ctx.fillText(l, x, 2172 + k * 42));
  });
  return canvas;
}

const LETTER = {
  title: "Эцэг эх, асран хамгаалагч танд",
  what: "Манай анги SideQuest-ийг хамт хэрэглэх гэж байна. Энэ бол хүүхдийг дэлгэцээс холдуулж, бодит зүйл хийлгэдэг тоглоом. Өдөр бүр хөдлөх, бүтээх, танилцах, туслах, судлах богино даалгавар ирнэ. Хүүхэд хийгээд зургаа авахад ангийнхан нь баталж, долоо хоногийн мангасыг хамтдаа ялдаг.",
  factsTitle: "Таны мэдэх ёстой зүйл",
  facts: [
    "Үнэгүй, зар сурталчилгаагүй. Оролцох эсэх нь сайн дурынх.",
    ...(PARENT_CONSENT.on
      ? [
          "Танай зөвшөөрөлгүйгээр 18 хүрээгүй хүүхэд орохгүй. Хүүхэд бүртгүүлэхдээ таны имэйлийг бичихэд танд холбоос очно.",
          "Зөвшөөрлөө тэр холбоосоороо хүссэн үедээ буцааж, бүртгэлийг нь бүр мөсөн устгаж болно.",
        ]
      : [
          "Та зөвшөөрөхгүй бол хүүхэд, багшид нь хэлээрэй.",
          `Хүүхдийнхээ бүртгэлийг хэдийд ч бүр мөсөн устгуулж болно${CONTACT_EMAIL ? `: ${CONTACT_EMAIL}` : ""}.`,
        ]),
    "Ангийн багт чат, байршил байхгүй. Ангийн зургийг ангийнхан, багш, SideQuest-ийн админ л харна. Багш аль ч зургийг устгаж чадна.",
    "Хүүхэд ангиас гадна найзуудтайгаа баг болж болно. Тэр багт чат бий, байршлаа өөрөө асаавал багийнхан нь харна. Энэ талаар хүүхэдтэйгээ ярилцаарай.",
  ],
  dataTitle: "Бид юу хадгалдаг вэ?",
  data: `Хүүхдийн нэр, имэйл, төрсөн огноо, илгээсэн зураг${PARENT_CONSENT.on ? ", мөн таны имэйл" : ""}. Мэдээллийг зарахгүй. Бүрэн жагсаалт:`,
};

/** What the parents have to know before their child joins, with a line for the teacher's name. */
export async function drawLetter({ name, school }: Pick<ClassSheet, "name" | "school">): Promise<HTMLCanvasElement> {
  const { canvas, ctx } = await start(`${name} ${school} ${Object.values(LETTER).flat().join(" ")} Ангийн багш Утас Огноо SIDEQUEST ${SITE}/privacy`, A4.w, A4.h);
  paper(ctx);
  head(ctx, school);
  ctx.textAlign = "left";
  const left = 150;
  const wide = A4.w - 2 * left;
  let y = 330;

  const write = (text: string, size: number, weight: number, x = left, width = wide) => {
    ctx.font = plain(size, weight);
    for (const line of wrap(ctx, text, width)) {
      ctx.fillText(line, x, y);
      y += size * 1.42;
    }
  };
  const heading = (text: string) => {
    y += 44;
    ctx.font = big(50);
    ctx.fillText(text, left, y);
    y += 74;
  };

  ctx.font = big(fit(ctx, LETTER.title, 78, wide));
  ctx.fillText(LETTER.title, left, y);
  y += 72;
  write(`${name} анги`, 42, 700);
  y += 26;
  write(LETTER.what, 37, 600);
  heading(LETTER.factsTitle);
  for (const fact of LETTER.facts) {
    ctx.fillRect(left, y - 25, 20, 20);
    write(fact, 37, 600, left + 52, wide - 52);
    y += 17;
  }
  heading(LETTER.dataTitle);
  write(LETTER.data, 37, 600);
  write(`${SITE}/privacy`, 37, 700);

  // Filled in by hand
  y = 2170;
  ctx.font = plain(37, 700);
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  for (const [text, x, end] of [["Ангийн багш", left, 1010], ["Утас", 1060, A4.w - left]] as const) {
    ctx.fillText(text, x, y);
    ctx.beginPath();
    ctx.moveTo(x + ctx.measureText(text).width + 20, y + 6);
    ctx.lineTo(end, y + 6);
    ctx.stroke();
  }
  return canvas;
}
