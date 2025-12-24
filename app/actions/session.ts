"use server";

import { revalidatePath } from "next/cache";
import { createSession, deleteSession, renameSession } from "@/lib/db/queries";

export async function createSessionAction(title: string, intro?: string | null) {
  const session = createSession(title, intro ?? null);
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
