import { NextResponse } from "next/server";
import { runArchivist } from "@/lib/agents/archivist";
import { runNarrator } from "@/lib/agents/narrator";
import {
  addMessage,
  createSession,
  deleteSession,
  listSessions,
  renameSession,
  setSessionIntroMessage,
} from "@/lib/db/queries";

export async function GET() {
  const sessions = listSessions();
  return NextResponse.json({ sessions });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const title = body?.title as string | undefined;
    const intro = (body?.intro as string | undefined) ?? null;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: "Invalid title" }, { status: 400 });
    }

    const session = createSession(title.trim(), null);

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
      // Route Handler経由でも初回ターンの情報を確実に残すため、Archivistを呼び出す。
      // UI側の導線に関係なく記録の一貫性を保つことで、後続ターンの検索精度を担保する。
      await runArchivist(session.id, session.current_generation_id, [
        { role: "user", content: trimmedIntro },
        { role: "assistant", content: narratorText || "" },
      ]);
      return NextResponse.json({
        session: { ...session, intro_message_id: assistantMessageId },
      });
    }
    return NextResponse.json({ session });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const sessionId = body?.sessionId as string | undefined;
    const title = body?.title as string | undefined;

    if (!sessionId || !title || !title.trim()) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    renameSession(sessionId, title.trim());
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const sessionId = body?.sessionId as string | undefined;

    if (!sessionId) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    deleteSession(sessionId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
