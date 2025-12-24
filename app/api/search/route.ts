import { NextResponse } from "next/server";
import { runSearcher } from "@/lib/agents/searcher";
import { getSession } from "@/lib/db/queries";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const sessionId = body?.sessionId as string | undefined;
    const query = body?.query as string | undefined;

    if (!sessionId || !query) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const session = getSession(sessionId);
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    const response = await runSearcher(
      sessionId,
      session.current_generation_id,
      query
    );

    return NextResponse.json({ response });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
