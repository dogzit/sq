// Workers may not compile WebAssembly while they run, and the bundler of Next.js would make the app do just that.
// So the engine of Prisma comes in through cloudflare/worker.mjs, and the generated client takes it from there.
import { readFileSync, writeFileSync } from "node:fs";

const file = new URL("../src/generated/prisma-worker/internal/class.ts", import.meta.url);
const before = readFileSync(file, "utf8");
const after = before.replace(/const \{ default: module \} = await import\("\.\/query_compiler_fast_bg\.wasm\?module"\)\s+return module/, "return globalThis.PRISMA_ENGINE");
if (after === before && !before.includes("globalThis.PRISMA_ENGINE")) {
  throw new Error("Prisma writes its client in another way now. Look at getQueryCompilerWasmModule in class.ts and change this script.");
}
writeFileSync(file, after);
