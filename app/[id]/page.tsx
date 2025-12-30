"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Markdown from "react-markdown";

import type {
  UUID,
  SessionMetadata,
  Message,
  ChunkedMessage,
} from "@/lib/types";
import Header from "@/components/Header";
import InputArea from "@/components/InputArea";

import styles from "./page.module.css";

export default function SessionPage() {
  const { id } = useParams<{ id: UUID }>();
  const [metadata, setMetadata] = useState<SessionMetadata>({
    id,
    title: "",
    location: "不明な場所",
    gameTime: "不明な時間",
    goal: "",
    createdAt: "",
    updatedAt: "",
  });
  const [messages, setMessages] = useState<Message[]>([]);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    fetch(`/api/sessions/${id}`)
      .then((res) => {
        if (!res.ok) {
          throw new Error("Failed to fetch session metadata");
        }
        return res.json();
      })
      .then((data: SessionMetadata) => {
        setMetadata(data);
      });

    fetch(`/api/sessions/${id}/messages`)
      .then((res) => {
        if (!res.ok) {
          throw new Error("Failed to fetch messages");
        }
        return res.json();
      })
      .then(({ messages }: { messages: Message[] }) => {
        setMessages(messages);
      });
  }, [id]);

  const onSubmit = (text: string) => {
    setMessages((prev) => [...prev, { role: "user", text }]);
    setGenerating(true);

    fetch(`/api/sessions/${id}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text }),
    }).then(async (res) => {
      if (!res.ok) {
        throw new Error("Failed to send message");
      }
      const reader = res.body?.getReader();
      if (!reader) {
        throw new Error("No response body");
      }

      const assistantMessage: Message = { role: "assistant", text: "" };

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }

        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          console.log(line);
          if (line.trim() === "") {
            continue;
          }
          if (line === "data: [DONE]") {
            return;
          }
          if (line.startsWith("data: ")) {
            try {
              const chunk: ChunkedMessage = JSON.parse(
                line.substring("data: ".length),
              );
              assistantMessage.text += chunk.delta.text;
              setMessages((prev) => {
                const lastMessage = prev[prev.length - 1];
                if (lastMessage && lastMessage.role === "assistant") {
                  return [...prev.slice(0, -1), assistantMessage];
                } else {
                  return [...prev, assistantMessage];
                }
              });
            } catch (e) {
              console.error("Failed to parse chunked message", e);
              continue;
            }
          }
        }
      }
    });
  };

  return (
    <>
      <Header title={metadata.title} backHref="/" />

      <ul className={styles.messages}>
        {messages.map((message, i) => (
          <li key={i}>
            <Message message={message} />
          </li>
        ))}
      </ul>

      <div className={styles.statusBar}>
        <span>
          <b>日時</b> {metadata.gameTime}
        </span>
        <span>
          <b>場所</b> {metadata.location}
        </span>
      </div>
      <InputArea
        placeholder="次に何をしますか？"
        buttonText="送信"
        onSubmit={onSubmit}
        resetAfterSubmit
        disabled={generating}
      />
    </>
  );
}

function Message({ message }: { message: Message }) {
  if (message.role !== "user" && message.role !== "assistant") {
    return null;
  }

  if (message.role === "user") {
    return (
      <div className={styles.userMessage}>
        <pre>{message.text}</pre>
      </div>
    );
  }

  if ("text" in message) {
    return (
      <div className={styles.assistantMessage}>
        <Markdown>{message.text}</Markdown>
      </div>
    );
  }

  return null;
}
