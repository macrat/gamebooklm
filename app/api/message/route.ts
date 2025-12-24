import { NextResponse } from "next/server";
import {
  addMessage,
  createGeneration,
  deleteMessage,
  getMessageById,
} from "@/lib/db/queries";

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const sessionId = body?.sessionId as string | undefined;
    const messageId = Number(body?.messageId);
    const content = body?.content as string | undefined;

    if (!sessionId || !Number.isFinite(messageId) || !content) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const message = getMessageById(messageId);
    if (!message) {
      return NextResponse.json({ error: "Message not found" }, { status: 404 });
    }

    const generationId = createGeneration(sessionId, "edit-message");
    const newMessageId = addMessage(
      sessionId,
      generationId,
      message.role,
      content,
      messageId
    );

    return NextResponse.json({ generationId, messageId: newMessageId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const sessionId = body?.sessionId as string | undefined;
    const messageId = Number(body?.messageId);

    if (!sessionId || !Number.isFinite(messageId)) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const generationId = createGeneration(sessionId, "delete-message");
    deleteMessage(sessionId, generationId, messageId);

    return NextResponse.json({ generationId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
