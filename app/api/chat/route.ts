import { NextResponse } from "next/server";
import { runArchivist } from "@/lib/agents/archivist";
import { buildNarratorRequest } from "@/lib/agents/narrator";
import { streamGenerateWithModel } from "@/lib/ai/client";
import { buildNarratorTools } from "@/lib/ai/tools";
import { formatSseEvent } from "@/lib/ai/sse";
import { addMessage, createGeneration, getSession } from "@/lib/db/queries";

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
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        const sendEvent = (event: string, data?: string) => {
          controller.enqueue(encoder.encode(formatSseEvent(event, data ?? "")));
        };

        let assistantText = "";

        try {
          // クライアント側で進行中を把握できるよう、開始時にステータスを通知する。
          sendEvent("status", JSON.stringify({ agent: "narrator", state: "start" }));

          const { system, messages } = buildNarratorRequest(
            sessionId,
            generationId,
            message
          );
          const tools = buildNarratorTools(sessionId, generationId);

          for await (const chunk of streamGenerateWithModel({
            system,
            messages,
            tools,
            temperature: 0.7,
          })) {
            assistantText += chunk;
            sendEvent("token", chunk);
          }

          sendEvent("status", JSON.stringify({ agent: "narrator", state: "done" }));

          const finalText = assistantText.trim();
          const assistantContent = finalText || "LLMの応答がありませんでした。";
          const userMessageId = addMessage(sessionId, generationId, "user", message);
          const assistantMessageId = addMessage(
            sessionId,
            generationId,
            "assistant",
            assistantContent
          );

          // 空応答時は記録対象が無いため、Archivist呼び出しを行わない。
          if (finalText) {
            try {
              sendEvent("status", JSON.stringify({ agent: "archivist", state: "start" }));
              await runArchivist(sessionId, generationId, [
                { role: "user", content: message },
                // 表示用フォールバックと記録内容を一致させ、空応答時の取りこぼしを防ぐ。
                { role: "assistant", content: assistantContent },
              ]);
              sendEvent("status", JSON.stringify({ agent: "archivist", state: "done" }));
            } catch (archivistError) {
              const archivistMessage =
                archivistError instanceof Error
                  ? archivistError.message
                  : "Archivist failed";
              sendEvent("error", archivistMessage);
            }
          }

          sendEvent(
            "done",
            JSON.stringify({
              generationId,
              userMessageId,
              assistantMessageId,
              message: assistantContent,
            })
          );
        } catch (error) {
          const message = error instanceof Error ? error.message : "Unknown error";
          sendEvent("error", message);
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
