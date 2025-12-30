import { generateText, streamText, Output } from "ai";
import type {
  SystemModelMessage,
  UserModelMessage,
  AssistantModelMessage,
} from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { z } from "zod";

import type { Message, ChunkedMessage } from "@/lib/types";

type AIMessage = SystemModelMessage | UserModelMessage | AssistantModelMessage;

function convertToAIMessages(messages: Message[]): AIMessage[] {
  return messages.map((msg) => {
    switch (msg.role) {
      case "system":
        return {
          role: "system",
          content: msg.text,
        } satisfies SystemModelMessage;
      case "user":
        return { role: "user", content: msg.text } satisfies UserModelMessage;
      case "assistant":
        return {
          role: "assistant",
          content: msg.text,
        } satisfies AssistantModelMessage;
      default:
        throw new Error(`Unknown message role: ${(msg as any).role}`);
    }
  });
}

export async function genObj<T extends z.ZodTypeAny>(
  messages: Message[],
  schema: T,
): Promise<z.infer<T>> {
  // DEBUG
  console.log("[genObj] messages:", messages);

  const { output } = await generateText({
    model: anthropic("claude-haiku-4-5"),
    messages: convertToAIMessages(messages),
    output: Output.object({
      schema: schema,
    }),
  });

  // DEBUG
  console.log("[genObj] output:", output);

  return schema.parse(output);
}

export function genText(
  messages: Message[],
  onFinish: (messages: Message[]) => void,
): ReadableStream<ChunkedMessage> {
  const stream = streamText({
    model: anthropic("claude-haiku-4-5"),
    messages: convertToAIMessages(messages),
  });
  const iter = stream.textStream[Symbol.asyncIterator]();

  let fullText = "";

  return new ReadableStream<ChunkedMessage>({
    async pull(controller) {
      const { value, done } = await iter.next();
      if (done) {
        controller.close();
        onFinish([{ role: "assistant", text: fullText }]);
        return;
      }
      fullText += value;
      controller.enqueue({ role: "assistant", delta: { text: value } });
    },
  });
}
