"use server";

import { revalidatePath } from "next/cache";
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
    const narratorText = await runNarrator(
      session.id,
      session.current_generation_id,
      intro.trim()
    );
    addMessage(
      session.id,
      session.current_generation_id,
      "user",
      intro.trim()
    );
    const assistantMessageId = addMessage(
      session.id,
      session.current_generation_id,
      "assistant",
      narratorText || "LLMの応答がありませんでした。"
    );
    setSessionIntroMessage(session.id, assistantMessageId);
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
