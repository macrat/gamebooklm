"use server";

import { revalidatePath } from "next/cache";
import { runNarrator } from "@/lib/agents/narrator";
import {
  addMessage,
  createSession,
  deleteSession,
  renameSession,
  setSessionIntroMessage,
} from "@/lib/db/queries";

export async function createSessionAction(title: string, intro?: string | null) {
  const session = createSession(title, null);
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

export async function renameSessionAction(sessionId: string, title: string) {
  renameSession(sessionId, title);
  revalidatePath("/");
  revalidatePath(`/session/${sessionId}`);
}

export async function deleteSessionAction(sessionId: string) {
  deleteSession(sessionId);
  revalidatePath("/");
}
