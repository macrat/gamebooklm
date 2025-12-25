import { describe, expect, it } from "vitest";
import { runNarrator } from "@/lib/agents/narrator";
import { runArchivist } from "@/lib/agents/archivist";
import { buildNarratorTools } from "@/lib/ai/tools";
import { createSession } from "@/lib/db/queries";
import type { AgentStatus } from "@/lib/agents/status";

describe("agent status events", () => {
  it("emits start and done for narrator", async () => {
    const session = createSession("Status Narrator", null);
    const gen = session.current_generation_id;
    const events: AgentStatus[] = [];

    // Narratorの処理開始と完了が順序通りに通知されることを確認する。
    await runNarrator(session.id, gen, "状況を説明して", (event) => events.push(event));

    expect(events).toEqual([
      { agent: "narrator", state: "start" },
      { agent: "narrator", state: "done" },
    ]);
  });

  it("emits searcher status when search tool runs", async () => {
    const session = createSession("Status Searcher", null);
    const gen = session.current_generation_id;
    const events: AgentStatus[] = [];

    const tools = buildNarratorTools(session.id, gen, (event) => events.push(event));
    // SearchツールがSearcherを呼ぶ前後でステータス通知されることを確認する。
    await tools.search.execute({ query: "未登録の情報" });

    expect(events).toEqual([
      { agent: "searcher", state: "start" },
      { agent: "searcher", state: "done" },
    ]);
  });

  it("emits start and done for archivist", async () => {
    const session = createSession("Status Archivist", null);
    const gen = session.current_generation_id;
    const events: AgentStatus[] = [];

    // Archivistは記録処理の開始/完了を必ず通知する。
    await runArchivist(
      session.id,
      gen,
      [{ role: "assistant", content: "テスト" }],
      (event) => events.push(event)
    );

    expect(events).toEqual([
      { agent: "archivist", state: "start" },
      { agent: "archivist", state: "done" },
    ]);
  });
});
