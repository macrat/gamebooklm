import { describe, expect, it } from "vitest";
import {
  createGeneration,
  createSession,
  createTask,
  deleteTask,
  listTasks,
  updateTask,
} from "@/lib/db/queries";

describe("tasks", () => {
  it("creates, updates, and deletes tasks", () => {
    const session = createSession("Tasks", null);
    const gen = session.current_generation_id;

    const taskId = createTask(session.id, gen, "宝を探す", "active");
    let tasks = listTasks(session.id, gen);
    expect(tasks.length).toBe(1);
    expect(tasks[0].task_id).toBe(taskId);

    const gen2 = createGeneration(session.id, "complete-task");
    updateTask(session.id, gen2, taskId, "宝を探す", "done");
    tasks = listTasks(session.id, gen2);
    expect(tasks[0].status).toBe("done");

    const gen3 = createGeneration(session.id, "delete-task");
    deleteTask(session.id, gen3, taskId);
    tasks = listTasks(session.id, gen3);
    expect(tasks.length).toBe(0);
  });

  it("returns only the latest entry per task within the same generation", () => {
    const session = createSession("Tasks Latest", null);
    const gen = session.current_generation_id;

    const taskId = createTask(session.id, gen, "町に戻る", "active");
    // 同一世代内の更新が重複表示されないよう、最新の1件だけが返ることを確認する。
    updateTask(session.id, gen, taskId, "町に戻る", "done");

    const tasks = listTasks(session.id, gen);
    expect(tasks.length).toBe(1);
    expect(tasks[0].status).toBe("done");
  });
});
