import fs from "fs";
import os from "os";
import path from "path";

export type E2EEnv = {
  baseURL: string;
  dbPath: string;
  serverPid: number;
};

const envFile = path.join(os.tmpdir(), "rpglm-e2e-env.json");

export function writeE2EEnv(env: E2EEnv) {
  fs.writeFileSync(envFile, JSON.stringify(env), "utf-8");
}

export function readE2EEnv(): E2EEnv {
  if (!fs.existsSync(envFile)) {
    throw new Error("E2E env file missing. Did globalSetup run?");
  }
  const raw = fs.readFileSync(envFile, "utf-8");
  return JSON.parse(raw) as E2EEnv;
}

export function removeE2EEnv() {
  if (fs.existsSync(envFile)) {
    fs.rmSync(envFile);
  }
}
