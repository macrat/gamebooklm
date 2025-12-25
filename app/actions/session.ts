"use server";

import { revalidatePath } from "next/cache";
import { runArchivist } from "@/lib/agents/archivist";
import { runNarrator } from "@/lib/agents/narrator";
import {
  addMessage,
  createSession as createSessionRecord,
  deleteSession as deleteSessionRecord,
  renameSession as renameSessionRecord,
  setSessionIntroMessage,
} from "@/lib/db/queries";

// Server Action名はUI側の意図が一目で分かるよう短く揃え、呼び出し時の冗長さを減らす。
export async function createSession(title: string, intro?: string | null) {
  const session = createSessionRecord(title, null);
  if (intro && intro.trim().length > 0) {
    const trimmedIntro = intro.trim();
    const narratorText = await runNarrator(
      session.id,
      session.current_generation_id,
      trimmedIntro
    );
    addMessage(session.id, session.current_generation_id, "user", trimmedIntro);
    const assistantMessageId = addMessage(
      session.id,
      session.current_generation_id,
      "assistant",
      narratorText || "LLMの応答がありませんでした。"
    );
    setSessionIntroMessage(session.id, assistantMessageId);
    // イントロも1ターンとして扱い、初期世界観がナレッジグラフに残るようArchivistへ渡す。
    // 初回情報が欠けると後続の検索や整合性チェックで齟齬が生じるため、このタイミングで記録する。
    await runArchivist(session.id, session.current_generation_id, [
      { role: "user", content: trimmedIntro },
      { role: "assistant", content: narratorText || "" },
    ]);
    revalidatePath("/");
    return { ...session, intro_message_id: assistantMessageId };
  }
  revalidatePath("/");
  return session;
}

export async function renameSession(sessionId: string, title: string) {
  renameSessionRecord(sessionId, title);
  revalidatePath("/");
  revalidatePath(`/session/${sessionId}`);
}

export async function deleteSession(sessionId: string) {
  deleteSessionRecord(sessionId);
  revalidatePath("/");
}
