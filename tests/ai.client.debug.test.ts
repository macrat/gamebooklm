import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateWithModel } from "@/lib/ai/client";

const savedEnv: Record<string, string | undefined> = {};

beforeEach(() => {
  savedEnv.LLM_DEBUG = process.env.LLM_DEBUG;
});

afterEach(() => {
  if (savedEnv.LLM_DEBUG === undefined) {
    delete process.env.LLM_DEBUG;
  } else {
    process.env.LLM_DEBUG = savedEnv.LLM_DEBUG;
  }
  vi.restoreAllMocks();
});

describe("LLM debug logging", () => {
  it("logs when debug mode is enabled", async () => {
    process.env.LLM_DEBUG = "1";
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => undefined);

    // デバッグモード時に入出力ログが出ることを確認する。
    await generateWithModel({
      system: "system",
      messages: [],
    });

    expect(infoSpy).toHaveBeenCalled();
  });

  it("does not log when debug mode is disabled", async () => {
    delete process.env.LLM_DEBUG;
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => undefined);

    // 無効時はログが出ないことを確認し、通常運用のノイズを防ぐ。
    await generateWithModel({
      system: "system",
      messages: [],
    });

    expect(infoSpy).not.toHaveBeenCalled();
  });
});
