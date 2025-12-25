import { NextResponse } from "next/server";
import { rollbackSession, getSession, isGenerationInSession } from "@/lib/db/queries";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const sessionId = body?.sessionId as string | undefined;
    const generationId = Number(body?.generationId);

    if (!sessionId || !Number.isFinite(generationId)) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const session = getSession(sessionId);
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    // 巻き戻し対象が同一セッションの世代であることを保証し、誤った履歴操作を防ぐ。
    if (!isGenerationInSession(sessionId, generationId)) {
      return NextResponse.json({ error: "Generation not found" }, { status: 404 });
    }

    rollbackSession(sessionId, generationId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
