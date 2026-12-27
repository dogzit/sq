import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import { withRegionalCache } from "@opennextjs/cloudflare/overrides/incremental-cache/regional-cache";

export default {
  // The pages that are written at build time, and the numbers of /impact
  ...defineCloudflareConfig({ incrementalCache: withRegionalCache(r2IncrementalCache, { mode: "long-lived" }) }),
  // Not `npm run build`: that would write the Prisma client again, without cloudflare/prisma-engine.mjs
  buildCommand: "npx next build",
};
