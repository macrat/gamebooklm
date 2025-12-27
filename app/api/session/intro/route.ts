import { NextResponse } from "next/server";
import { getSession, getSessionIntro, updateSessionIntroMessage } from "@/lib/db/queries";

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const sessionId = body?.sessionId as string | undefined;
    const message = body?.message as string | undefined;

    if (!sessionId || !message || !message.trim()) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    // 存在しないセッションへの更新を防ぎ、404でUIに明示する。
    if (!getSession(sessionId)) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    // イントロ未登録なら更新できないため、事前に存在確認する。
    if (!getSessionIntro(sessionId)) {
      return NextResponse.json({ error: "Session intro not found" }, { status: 404 });
    }

    updateSessionIntroMessage(sessionId, message.trim());
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
