"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Markdown from "react-markdown";

import type {
  UUID,
  SessionMetadata,
  Message,
  ChunkedMessage,
  TextMessage,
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

      let narratorMessage: TextMessage = { role: "assistant", text: "" };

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
          if (line.trim() === "") {
            continue;
          }
          if (line === "data: [DONE]") {
            setGenerating(false);
            return;
          }
          if (line.startsWith("data: ")) {
            try {
              const chunk: ChunkedMessage = JSON.parse(
                line.substring("data: ".length),
              );
              if ("toolCall" in chunk) {
                setMessages((prev) => [
                  ...prev,
                  {
                    role: "assistant",
                    toolCall: chunk.toolCall,
                  },
                ]);
              } else if ("toolResult" in chunk) {
                setMessages((prev) => [
                  ...prev,
                  {
                    role: "tool",
                    toolResult: chunk.toolResult,
                  },
                ]);
                if (chunk.toolResult.name === "changeScene") {
                  const output = chunk.toolResult.output;
                  setMetadata((prev) => ({
                    ...prev,
                    location: (output.newLocation as string) || prev.location,
                    gameTime: (output.newGameTime as string) || prev.gameTime,
                  }));
                }
              } else {
                if (narratorMessage.id === chunk.id) {
                  narratorMessage.text += chunk.delta.text;
                } else {
                  narratorMessage = {
                    id: chunk.id,
                    role: "assistant",
                    text: chunk.delta.text,
                  };
                }

                setMessages((prev) => {
                  const lastMessage = prev[prev.length - 1];
                  if (
                    lastMessage &&
                    lastMessage.id === narratorMessage.id &&
                    lastMessage.role === "assistant"
                  ) {
                    return [...prev.slice(0, -1), narratorMessage];
                  } else {
                    return [...prev, narratorMessage];
                  }
                });
              }
            } catch (e) {
              console.error("Failed to parse chunked message", e);
              continue;
            }
          }
        }
      }
      setGenerating(false);
    });
  };

  return (
    <>
      <Header title={metadata.title} backHref="/" />

      <ul className={styles.messages}>
        {messages.map((message, i) => (
          <li key={i}>
            <Message
              message={message}
              isLastMessage={i === messages.length - 1}
              onChoiceClick={(choice) => onSubmit(choice)}
            />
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

function Message({
  message,
  isLastMessage,
  onChoiceClick,
}: {
  message: Message;
  isLastMessage?: boolean;
  onChoiceClick: (choice: string) => void;
}) {
  if (
    message.role !== "user" &&
    message.role !== "assistant" &&
    message.role !== "tool"
  ) {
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

  if ("toolCall" in message) {
    switch (message.toolCall.name) {
      case "diceRoll":
        if (!isLastMessage) {
          return null;
        }
        return (
          <div className={styles.assistantMessage}>
            <b>🎲 {message.toolCall.input.action as string}</b> (成功率{" "}
            {message.toolCall.input.threshold as number}%) ...
          </div>
        );
      case "changeScene":
        return null;
      case "updateGoal":
        return null;
      case "showPrompt":
        return null;
      default:
        console.warn("予期しないツール呼び出し:", message.toolCall);
        return null;
    }
  }

  if ("toolResult" in message) {
    const output = message.toolResult.output;

    switch (message.toolResult.name) {
      case "diceRoll":
        return (
          <div className={styles.assistantMessage}>
            <b>🎲 {output.action as string}</b> (成功率{" "}
            {output.threshold as number}%) ...{" "}
            {output.success ? "成功！" : "失敗。"}
          </div>
        );
      case "changeScene":
        if (
          output.oldLocation !== output.newLocation &&
          output.oldGameTime !== output.newGameTime
        ) {
          return (
            <div className={styles.changeScene}>
              <span>
                {output.newLocation as string} ({output.newGameTime as string})
              </span>
            </div>
          );
        } else if (
          output.oldLocation === output.newLocation &&
          output.oldGameTime !== output.newGameTime
        ) {
          return (
            <div className={styles.changeScene}>
              <span>{output.newGameTime as string}</span>
            </div>
          );
        } else if (
          output.oldLocation !== output.newLocation &&
          output.oldGameTime === output.newGameTime
        ) {
          return (
            <div className={styles.changeScene}>
              <span>{output.newLocation as string}</span>
            </div>
          );
        }
      case "updateGoal":
        return (
          <div className={styles.updateGoal}>
            <b>🎯 {output.oldGoal ? "新たな目標" : "このゲームの目標"}</b>
            {output.newGoal as string}
          </div>
        );
      case "showPrompt":
        if (!isLastMessage || !output.choices) {
          return null;
        }

        return (
          <ShowPromptMessage
            choices={output.choices as string[]}
            onChoiceClick={onChoiceClick}
          />
        );
      default:
        console.warn("予期しないツール結果:", message.toolResult);
        return null;
    }
  }

  return null;
}

function ShowPromptMessage({
  choices,
  onChoiceClick,
}: {
  choices: string[];
  onChoiceClick: (choice: string) => void;
}) {
  const [freeInput, setFreeInput] = useState("");

  return (
    <div className={styles.choices}>
      <ol>
        {choices.map((choice, i) => (
          <li key={i}>
            <button onClick={() => onChoiceClick(choice)}>{choice}</button>
          </li>
        ))}
        <li>
          <form
            onSubmit={(ev) => {
              ev.preventDefault();
              onChoiceClick(freeInput);
            }}
          >
            <input
              className={styles.freeInput}
              placeholder="その他（自由入力）"
              value={freeInput}
              onChange={(e) => setFreeInput(e.target.value)}
            />
          </form>
        </li>
      </ol>
    </div>
  );
}
