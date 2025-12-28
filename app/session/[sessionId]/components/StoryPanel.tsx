"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { MessageRecord, SessionIntroRecord } from "@/lib/types/models";
import { createSseParser } from "@/lib/ai/sse";
import ChatComposer from "./ChatComposer";
import MessageItem from "./MessageItem";

export type StoryPanelProps = {
  sessionId: string;
  initialMessages: MessageRecord[];
  currentGenerationId: number;
  intro: SessionIntroRecord | null;
};

export default function StoryPanel({
  sessionId,
  initialMessages,
  currentGenerationId,
  intro,
}: StoryPanelProps) {
  const router = useRouter();
  const [messages, setMessages] = useState<MessageRecord[]>(initialMessages);
  const [isSending, setIsSending] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const pendingIdsRef = useRef<{ userId: number | null; assistantId: number | null }>({
    userId: null,
    assistantId: null,
  });

  useEffect(() => {
    setMessages(initialMessages);
  }, [initialMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const formatStatusText = (payload: string) => {
    try {
      const data = JSON.parse(payload) as { agent?: string; state?: string };
      const agentLabel =
        data.agent === "narrator"
          ? "Narrator"
          : data.agent === "searcher"
            ? "Searcher"
            : data.agent === "archivist"
              ? "Archivist"
              : (data.agent ?? "Status");
      const stateLabel =
        data.state === "start"
          ? "開始"
          : data.state === "done"
            ? "完了"
            : (data.state ?? "更新");
      return `${agentLabel} ${stateLabel}`;
    } catch {
      return payload;
    }
  };

  const applyFinalMessage = (payload: {
    generationId?: number;
    userMessageId?: number;
    assistantMessageId?: number;
    message?: string;
  }) => {
    const { userId, assistantId } = pendingIdsRef.current;
    if (!userId || !assistantId) return;

    setMessages((prev) =>
      prev.map((msg) => {
        if (msg.id === userId) {
          return {
            ...msg,
            id: payload.userMessageId ?? msg.id,
            generation_id: payload.generationId ?? msg.generation_id,
          };
        }
        if (msg.id === assistantId) {
          return {
            ...msg,
            id: payload.assistantMessageId ?? msg.id,
            generation_id: payload.generationId ?? msg.generation_id,
            content: payload.message ?? msg.content,
          };
        }
        return msg;
      })
    );
    pendingIdsRef.current = { userId: null, assistantId: null };
  };

  const clearPendingMessages = (nextStatus: string | null) => {
    const { userId, assistantId } = pendingIdsRef.current;
    // 失敗時に仮メッセージを残さず削除し、再送信しやすいUI状態に戻す。
    if (userId || assistantId) {
      setMessages((prev) =>
        prev.filter((msg) => msg.id !== userId && msg.id !== assistantId)
      );
    }
    pendingIdsRef.current = { userId: null, assistantId: null };
    setStatusText(nextStatus);
    setIsSending(false);
  };

  const sendMessage = async (content: string) => {
    setIsSending(true);
    setStatusText("送信準備中");
    const timestamp = Date.now();
    const pendingUserId = timestamp;
    const pendingAssistantId = timestamp + 1;
    pendingIdsRef.current = { userId: pendingUserId, assistantId: pendingAssistantId };

    setMessages((prev) => [
      ...prev,
      {
        id: pendingUserId,
        session_id: sessionId,
        generation_id: currentGenerationId,
        role: "user",
        content,
        created_at: new Date().toISOString(),
        edited_from_id: null,
      },
      {
        id: pendingAssistantId,
        session_id: sessionId,
        generation_id: currentGenerationId,
        role: "assistant",
        content: "",
        created_at: new Date().toISOString(),
        edited_from_id: null,
      },
    ]);

    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify({ sessionId, message: content }),
    });

    if (!response.ok) {
      clearPendingMessages("送信エラー");
      return;
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const data = await response.json();
      if (data?.message) {
        applyFinalMessage({
          generationId: data.generationId,
          userMessageId: data.userMessageId,
          assistantMessageId: data.assistantMessageId,
          message: data.message,
        });
      }
      setStatusText(null);
      setIsSending(false);
      router.refresh();
      return;
    }

    if (!response.body) {
      clearPendingMessages("ストリーミング未対応");
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    const parse = createSseParser();
    let assistantText = "";
    let hasDone = false;
    let hasError = false;
    let errorStatus: string | null = null;

    // SSEを逐次読み取り、Narratorの返答をリアルタイムに反映する。
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      const events = parse(chunk);
      for (const event of events) {
        if (event.event === "token") {
          assistantText += event.data;
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === pendingAssistantId ? { ...msg, content: assistantText } : msg
            )
          );
          continue;
        }

        if (event.event === "status") {
          setStatusText(formatStatusText(event.data));
          continue;
        }

        if (event.event === "error") {
          // Archivistの失敗はdoneと併せて通知されるため、errorだけでは仮メッセージを消さない。
          const message = event.data ? `エラー: ${event.data}` : "エラー";
          errorStatus = message;
          setStatusText(message);
          hasError = true;
          continue;
        }

        if (event.event === "done") {
          hasDone = true;
          try {
            const payload = JSON.parse(event.data) as {
              generationId?: number;
              userMessageId?: number;
              assistantMessageId?: number;
              message?: string;
            };
            applyFinalMessage(payload);
          } catch {
            // JSON形式でない場合は無視する。
          }
          setIsSending(false);
          router.refresh();
        }
      }
    }

    if (!hasDone) {
      if (hasError) {
        clearPendingMessages(errorStatus ?? "エラー");
        return;
      }
      clearPendingMessages("ストリーミングが中断されました");
      return;
    }
    setIsSending(false);
  };

  const rollbackToGeneration = async (generationId: number) => {
    await fetch("/api/rollback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, generationId }),
    });
    router.refresh();
  };

  const updateMessage = async (messageId: number, content: string) => {
    await fetch("/api/message", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, messageId, content }),
    });
    router.refresh();
  };

  const updateIntroMessage = async (content: string) => {
    await fetch("/api/session/intro", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, message: content }),
    });
    router.refresh();
  };

  const deleteMessage = async (messageId: number) => {
    await fetch("/api/message", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, messageId }),
    });
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-6">
      {statusText && (
        <div
          data-testid="agent-status"
          className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700"
        >
          {statusText}
        </div>
      )}
      <div className="space-y-4">
        {/* イントロは世代管理外のため、先頭に固定表示しつつ巻き戻し操作は無効にする。 */}
        {intro ? (
          <MessageItem
            message={{
              id: -1,
              session_id: sessionId,
              generation_id: 0,
              role: "assistant",
              content: intro.assistant_message,
              created_at: intro.created_at,
              edited_from_id: null,
            }}
            onRollback={() => undefined}
            onUpdate={updateIntroMessage}
            onDelete={() => undefined}
            isBusy={isSending}
            allowRollback={false}
            allowDelete={false}
          />
        ) : null}
        {messages.map((message) => (
          <MessageItem
            key={message.id}
            message={message}
            onRollback={() => rollbackToGeneration(message.generation_id)}
            onUpdate={(content) => updateMessage(message.id, content)}
            onDelete={() => deleteMessage(message.id)}
            isBusy={isSending}
          />
        ))}
        <div ref={bottomRef} />
      </div>
      <ChatComposer onSend={sendMessage} disabled={isSending} />
    </div>
  );
}
