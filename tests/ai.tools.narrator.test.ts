import { describe, expect, it } from "vitest";
import { buildNarratorTools } from "@/lib/ai/tools";
import { createSession, listTasks } from "@/lib/db/queries";

describe("narrator tools", () => {
  it("updates and deletes tasks by content", async () => {
    const session = createSession("Narrator Tools", null);
    const gen = session.current_generation_id;
    const tools = buildNarratorTools(session.id, gen);

    // LLMがtask_idを把握できない前提のため、表示内容ベースの操作が成立することを確認する。
    await tools.update_tasks.execute({ add: ["宝を探す", "村に戻る"] });

    let tasks = listTasks(session.id, gen);
    expect(tasks.length).toBe(2);

    await tools.update_tasks.execute({
      update: [{ target: "宝を探す", content: "宝を探し出す", status: "done" }],
    });

    tasks = listTasks(session.id, gen);
    const updated = tasks.find((task) => task.content === "宝を探し出す");
    expect(updated?.status).toBe("done");

    await tools.update_tasks.execute({ delete: ["村に戻る"] });

    tasks = listTasks(session.id, gen);
    expect(tasks.length).toBe(1);
    expect(tasks[0].content).toBe("宝を探し出す");
  });
});
