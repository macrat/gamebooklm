"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { MessageRecord } from "@/lib/types/models";
import ChatComposer from "./ChatComposer";
import MessageItem from "./MessageItem";

export type StoryPanelProps = {
  sessionId: string;
  initialMessages: MessageRecord[];
  currentGenerationId: number;
};

export default function StoryPanel({
  sessionId,
  initialMessages,
  currentGenerationId,
}: StoryPanelProps) {
  const router = useRouter();
  const [messages, setMessages] = useState<MessageRecord[]>(initialMessages);
  const [isSending, setIsSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMessages(initialMessages);
  }, [initialMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async (content: string) => {
    setIsSending(true);
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, message: content }),
    });
    const data = await response.json();
    if (data?.message) {
      setMessages((prev) => [
        ...prev,
        {
          id: data.userMessageId,
          session_id: sessionId,
          generation_id: data.generationId ?? currentGenerationId,
          role: "user",
          content,
          created_at: new Date().toISOString(),
          edited_from_id: null,
        },
        {
          id: data.assistantMessageId,
          session_id: sessionId,
          generation_id: data.generationId ?? currentGenerationId,
          role: "assistant",
          content: data.message,
          created_at: new Date().toISOString(),
          edited_from_id: null,
        },
      ]);
    }
    setIsSending(false);
    router.refresh();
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
      <div className="space-y-4">
        {messages.map((message) => (
          <MessageItem
            key={message.id}
            message={message}
            onRollback={() => rollbackToGeneration(message.generation_id)}
            onUpdate={(content) => updateMessage(message.id, content)}
            onDelete={() => deleteMessage(message.id)}
          />
        ))}
        <div ref={bottomRef} />
      </div>
      <ChatComposer onSend={sendMessage} disabled={isSending} />
    </div>
  );
}
