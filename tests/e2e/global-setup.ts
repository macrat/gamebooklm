import fs from "fs";
import net from "net";
import os from "os";
import path from "path";
import { spawn } from "child_process";
import { writeE2EEnv } from "./e2e-env";

const retryLimit = 5;
const readinessTimeoutMs = 20_000;

// E2EのDBは一時領域に置き、並列実行でも衝突しない名前にする。
function makeTempDbPath() {
  const nonce = `${process.pid}-${Date.now()}`;
  return path.join(os.tmpdir(), `gamebooklm-e2e-${nonce}.sqlite`);
}

async function getFreePort() {
  return new Promise<number>((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("Unable to acquire a port"));
        return;
      }
      const port = address.port;
      server.close(() => resolve(port));
    });
  });
}

async function waitForServer(url: string) {
  const start = Date.now();
  while (Date.now() - start < readinessTimeoutMs) {
    try {
      const response = await fetch(url, { method: "GET" });
      if (response.status >= 200 && response.status < 500) {
        return;
      }
    } catch {
      // ignore until timeout
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`Server did not start within ${readinessTimeoutMs}ms`);
}

async function runCommand(command: string, args: string[], env: NodeJS.ProcessEnv) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, {
      env,
      stdio: "inherit",
      cwd: process.cwd(),
    });

    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${command} ${args.join(" ")} failed with ${code}`));
      }
    });
  });
}

export default async function globalSetup() {
  const dbPath = makeTempDbPath();

  if (fs.existsSync(dbPath)) {
    fs.rmSync(dbPath);
  }

  const buildEnv = {
    ...process.env,
    LLM_PROVIDER: "mock",
    LLM_MODEL: "mock",
    GAMEBOOKLM_DB_PATH: dbPath,
  };

  try {
    await runCommand("npm", ["run", "build"], buildEnv);
  } catch (error) {
    throw error;
  }

  for (let attempt = 0; attempt < retryLimit; attempt += 1) {
    const port = await getFreePort();
    const baseURL = `http://localhost:${port}`;

    const child = spawn("npm", ["run", "start", "--", "--port", String(port)], {
      env: {
        ...process.env,
        PORT: String(port),
        LLM_PROVIDER: "mock",
        LLM_MODEL: "mock",
        GAMEBOOKLM_DB_PATH: dbPath,
      },
      stdio: "inherit",
      cwd: process.cwd(),
    });

    try {
      await waitForServer(baseURL);
      writeE2EEnv({ baseURL, dbPath, serverPid: child.pid ?? 0 });
      return;
    } catch (error) {
      if (child.pid) {
        try {
          process.kill(child.pid);
        } catch {
          // ignore kill errors
        }
      }
      if (attempt === retryLimit - 1) {
        throw error;
      }
    }
  }
}
