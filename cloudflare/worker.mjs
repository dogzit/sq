// What Cloudflare runs: the app as OpenNext built it, the engine of Prisma, and the jobs of the day.
import engine from "../src/generated/prisma-worker/internal/query_compiler_fast_bg.wasm";
import app from "../.open-next/worker.js";

globalThis.PRISMA_ENGINE = engine;

/** The times are those of "triggers" in wrangler.jsonc, in UTC. Mongolia is eight hours ahead. */
const JOBS = {
  "0 0 * * *": "/api/cron/safe-mode-daily",
  "0 23 * * *": "/api/cron/ai-daily-quests",
  "0 2 * * *": "/api/cron/reminders/morning",
  "0 12 * * *": "/api/cron/reminders/evening",
};

const worker = {
  fetch: app.fetch,
  async scheduled({ cron }, env, ctx) {
    const path = JOBS[cron];
    if (!path) throw new Error(`No job for "${cron}"`);
    const request = new Request(new URL(path, env.NEXT_PUBLIC_APP_URL), { headers: { authorization: `Bearer ${env.CRON_SECRET}` } });
    const answer = await app.fetch(request, env, ctx);
    const text = (await answer.text()).slice(0, 500);
    if (!answer.ok) throw new Error(`${path} answered ${answer.status}: ${text}`);
    console.log(path, answer.status, text);
  },
};
export default worker;
