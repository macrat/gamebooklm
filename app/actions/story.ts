"use server";

import { revalidatePath } from "next/cache";
import {
  addMessage,
  createGeneration,
  deleteMessage,
  getMessageById,
  rollbackSession,
} from "@/lib/db/queries";

export async function editMessageAction(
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

export async function deleteMessageAction(sessionId: string, messageId: number) {
  const message = getMessageById(messageId);
  if (!message) throw new Error("Message not found");

  const generationId = createGeneration(sessionId, "delete-message");
  deleteMessage(sessionId, generationId, messageId);

  revalidatePath(`/session/${sessionId}`);
  return { generationId };
}

export async function rollbackToMessageAction(
  sessionId: string,
  messageId: number
) {
  const message = getMessageById(messageId);
  if (!message) throw new Error("Message not found");

  rollbackSession(sessionId, message.generation_id);
  revalidatePath(`/session/${sessionId}`);
}
