import nextEnv from "@next/env";
import { createJiti } from "jiti";
import path from "node:path";
nextEnv.loadEnvConfig(process.cwd());
const source = path.resolve("src");
const load = createJiti(import.meta.url, { alias: { "@": source } });
try {
  const { run } = load("@/modules/trust-safety/server/worker.ts");
  await run(process.argv[2]);
} catch (error) {
  console.error("Trust & Safety command stopped.", error.name, error.status || "", error.code || "");
  process.exitCode = 1;
}
