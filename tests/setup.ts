import { afterEach, beforeEach } from "vitest";
import { closeDb } from "@/lib/db/index";

const CLEAN_ENV_KEYS = [
  "XAI_API_KEY",
  "XAI_BASE_URL",
  "ANTHROPIC_API_KEY",
  "GOOGLE_GENERATIVE_AI_API_KEY",
  "OPENAI_API_KEY",
  "OPENAI_BASE_URL",
  "OLLAMA_API_KEY",
  "OLLAMA_BASE_URL",
  "LLM_MODEL",
] as const;

beforeEach(() => {
  // テスト時はメモリDBに固定し、実ファイルを作らないようにする。
  process.env.GAMEBOOKLM_DB_PATH = ":memory:";
  // 実環境のキーが残らないようにし、テスト結果が環境に左右されるのを防ぐ。
  for (const key of CLEAN_ENV_KEYS) {
    delete process.env[key];
  }
  // モックプロバイダを使うことで外部APIに依存しないテストを実現する。
  process.env.LLM_PROVIDER = "mock";
  // 必須のモデル指定を入れて、起動前チェックで弾かれないようにする。
  process.env.LLM_MODEL = "mock";
  closeDb();
});

afterEach(() => {
  closeDb();
});
