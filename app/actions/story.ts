"use server";

import { revalidatePath } from "next/cache";
import {
  addMessage,
  createGeneration,
  deleteMessage as deleteMessageRecord,
  getMessageById,
  rollbackSession,
} from "@/lib/db/queries";

// メッセージ操作のServer Action名を短く統一し、UI側の意図を直感的に伝える。
export async function editMessage(
  sessionId: string,
  messageId: number,
  content: string
) {
  const message = getMessageById(messageId);
  if (!message) throw new Error("Message not found");

  const generationId = createGeneration(sessionId, "edit-message");
  const newMessageId = addMessage(
    sessionId,
    generationId,
    message.role,
    content,
    messageId
  );

  revalidatePath(`/session/${sessionId}`);
  return { generationId, newMessageId };
}

export async function deleteMessage(sessionId: string, messageId: number) {
  const message = getMessageById(messageId);
  if (!message) throw new Error("Message not found");

  const generationId = createGeneration(sessionId, "delete-message");
  deleteMessageRecord(sessionId, generationId, messageId);

  revalidatePath(`/session/${sessionId}`);
  return { generationId };
}

export async function rollbackToMessage(
  sessionId: string,
  messageId: number
) {
  const message = getMessageById(messageId);
  if (!message) throw new Error("Message not found");

  rollbackSession(sessionId, message.generation_id);
  revalidatePath(`/session/${sessionId}`);
}
