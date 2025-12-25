import fs from "fs";
import { readE2EEnv, removeE2EEnv } from "./e2e-env";

export default async function globalTeardown() {
  let env: ReturnType<typeof readE2EEnv> | null = null;
  try {
    env = readE2EEnv();
  } catch {
    return;
  }

  if (!env) return;

  if (env.serverPid) {
    try {
      process.kill(env.serverPid);
    } catch {
      // ignore
    }
  }

  if (fs.existsSync(env.dbPath)) {
    fs.rmSync(env.dbPath);
  }

  removeE2EEnv();
}
