import { NextResponse } from "next/server";
import {
  createSession,
  deleteSession,
  listSessions,
  renameSession,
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

    const session = createSession(title.trim(), intro);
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
