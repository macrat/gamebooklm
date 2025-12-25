import { beforeEach, afterEach } from "vitest";
import { closeDb } from "@/lib/db/index";

beforeEach(() => {
  // テスト時はメモリDBに固定し、実ファイルを作らないようにする。
  process.env.GAMEBOOKLM_DB_PATH = ":memory:";
  // モックプロバイダを使うことで外部APIに依存しないテストを実現する。
  process.env.LLM_PROVIDER = "mock";
  closeDb();
});

afterEach(() => {
  closeDb();
});
