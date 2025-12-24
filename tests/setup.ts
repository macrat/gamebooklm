import { beforeEach, afterEach } from "vitest";
import { closeDb } from "@/lib/db/index";

beforeEach(() => {
  process.env.RPG_LM_DB_PATH = ":memory:";
  process.env.LLM_MODE = "mock";
  closeDb();
});

afterEach(() => {
  closeDb();
});
