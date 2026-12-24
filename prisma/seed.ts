import { config } from "dotenv";
import { resolve } from "path";
config({ path: resolve(__dirname, "../.env") });

import { neonConfig } from "@neondatabase/serverless";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";
import ws from "ws";
import { MEDALS } from "../src/lib/medals";
import { SHOP_ITEMS } from "../src/lib/shop-catalog";
import { TRIVIA_BANK } from "../src/lib/trivia-bank";

neonConfig.webSocketConstructor = ws;

let connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is not set");
}
// Strip channel_binding param — not supported by Neon serverless
connectionString = connectionString.replace(/&?channel_binding=[^&]*/g, "").replace(/\?&/, "?");

const local = ["localhost", "127.0.0.1"].includes(new URL(connectionString).hostname);
const adapter = local ? new PrismaPg({ connectionString }) : new PrismaNeon({ connectionString });
const prisma = new PrismaClient({ adapter } as any);

async function main() {
  // Quest-уудыг AI үүсгэдэг тул template/category seed хийхгүй.

  for (const item of SHOP_ITEMS) {
    const data = { ...item, durationHours: item.durationHours ?? 24 };
    await prisma.shopItem.upsert({ where: { name: item.name }, update: data, create: data });
  }

  for (const medal of MEDALS) {
    await prisma.achievement.upsert({ where: { key: medal.key }, update: medal, create: medal });
  }

  // Our own questions have no author. The right answer moves to a place that depends on the question only.
  let questions = 0;
  for (const [i, { question, options }] of TRIVIA_BANK.entries()) {
    if (await prisma.triviaQuestion.findFirst({ where: { question, creatorId: null }, select: { id: true } })) continue;
    const correctIndex = (i * 7 + question.length) % 4;
    const [right, ...wrong] = options;
    await prisma.triviaQuestion.create({
      data: {
        question,
        options: [...wrong.slice(0, correctIndex), right, ...wrong.slice(correctIndex)],
        correctIndex,
        coinReward: 5,
        xpReward: 10,
        status: "APPROVED",
      },
    });
    questions++;
  }

  console.log(`Shop items: ${SHOP_ITEMS.length}, medals: ${MEDALS.length}, new questions: ${questions}`);
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
