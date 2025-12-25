import fs from "fs";
import { e2eDbPath } from "./e2e-db";

export default async function globalTeardown() {
  if (fs.existsSync(e2eDbPath)) {
    fs.rmSync(e2eDbPath);
  }
}
