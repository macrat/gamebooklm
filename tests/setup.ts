import { beforeEach, afterEach } from "vitest";
import { closeDb } from "@/lib/db/index";

beforeEach(() => {
  // テスト時はメモリDBに固定し、実ファイルを作らないようにする。
  process.env.GAMEBOOKLM_DB_PATH = ":memory:";
  process.env.LLM_MODE = "mock";
  closeDb();
});

afterEach(() => {
  closeDb();
});
