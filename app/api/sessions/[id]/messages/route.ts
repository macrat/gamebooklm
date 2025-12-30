import { type NextRequest, NextResponse } from "next/server";

import { defaultDB } from "@/lib/db";
import { genText } from "@/lib/ai";

export async function GET(
  _req: NextRequest,
  ctx: RouteContext<"/api/sessions/[id]/messages">,
) {
  const { id } = await ctx.params;

  const db = await defaultDB();
  const sess = await db.getSession(id);

  const messages = await sess.listMessages();

  return NextResponse.json({ messages });
}

export async function POST(
  req: NextRequest,
  ctx: RouteContext<"/api/sessions/[id]/messages">,
) {
  const { id } = await ctx.params;
  const { text } = await req.json();

  const db = await defaultDB();
  const sess = await db.getSession(id);

  await sess.addMessage({ role: "user", text });

  const stream = genText(await sess.listMessages(), async (messages) => {
    await sess.addMessage(...messages);
  });

  return new NextResponse(
    stream.pipeThrough(
      new TransformStream({
        transform(chunk, controller) {
          controller.enqueue(`data: ${JSON.stringify(chunk)}\n\n`);
        },
      }),
    ),
    {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    },
  );
}
