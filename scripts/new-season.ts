/**
 * End the season: save everybody's results and quests, then start the game from zero without teams.
 *
 *   npx tsx scripts/new-season.ts        shows what would happen and changes nothing
 *   npx tsx scripts/new-season.ts --go   does it
 *
 * Take a pg_dump of the database first. The history keeps numbers, quests and photos,
 * but chats, votes, comments and bought items live on only in that dump.
 */
import "dotenv/config";
import { neonConfig } from "@neondatabase/serverless";
import { PrismaNeon } from "@prisma/adapter-neon";
import ws from "ws";
import { PrismaClient } from "../src/generated/prisma/client";
import { previewSeason, startNewSeason } from "../src/lib/season";

neonConfig.webSocketConstructor = ws;

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const db = new PrismaClient({ adapter: new PrismaNeon({ connectionString: url }) });
  const go = process.argv.includes("--go");
  const report = go ? await startNewSeason(db) : await previewSeason(db);
  console.log(go ? "Done:" : "Would do this. Add --go to run it:", JSON.stringify(report, null, 2));
  await db.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
