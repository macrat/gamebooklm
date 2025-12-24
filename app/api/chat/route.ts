import { NextResponse } from "next/server";
import { runArchivist } from "@/lib/agents/archivist";
import { runNarrator } from "@/lib/agents/narrator";
import {
  addMessage,
  createGeneration,
  getSession,
} from "@/lib/db/queries";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const sessionId = body?.sessionId as string | undefined;
    const message = body?.message as string | undefined;

    if (!sessionId || !message) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const session = getSession(sessionId);
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    const generationId = createGeneration(sessionId, "turn");

    const narratorText = await runNarrator(sessionId, generationId, message);
    const userMessageId = addMessage(sessionId, generationId, "user", message);
    const assistantMessageId = addMessage(
      sessionId,
      generationId,
      "assistant",
      narratorText || "LLMの応答がありませんでした。"
    );

    await runArchivist(sessionId, generationId, [
      { role: "user", content: message },
      { role: "assistant", content: narratorText || "" },
    ]);

    return NextResponse.json({
      generationId,
      userMessageId,
      assistantMessageId,
      message: narratorText,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
