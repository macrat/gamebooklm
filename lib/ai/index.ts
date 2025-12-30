import { v7 as uuidv7 } from "uuid";
import {
  generateText,
  streamText,
  Output,
  type ToolSet,
  tool,
  stepCountIs,
  hasToolCall,
  type ToolResultPart,
} from "ai";
import type {
  AssistantModelMessage,
  SystemModelMessage,
  ToolModelMessage,
  UserModelMessage,
} from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { z } from "zod";

import type { Message, ChunkedMessage } from "@/lib/types";
import type { Session } from "@/lib/db";

type AIMessage =
  | SystemModelMessage
  | UserModelMessage
  | AssistantModelMessage
  | ToolModelMessage;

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
        if ("text" in msg) {
          return {
            role: "assistant",
            content: msg.text,
          } satisfies AssistantModelMessage;
        } else {
          return {
            role: "assistant",
            content: [
              {
                type: "tool-call",
                toolCallId: msg.toolCall.id,
                toolName: msg.toolCall.name,
                input: msg.toolCall.input,
              },
            ],
          } satisfies AssistantModelMessage;
        }
      case "tool":
        return {
          role: "tool",
          content: [
            {
              type: "tool-result",
              toolCallId: msg.toolResult.id,
              toolName: msg.toolResult.name,
              output: {
                type: "json",
                value: msg.toolResult.output,
              },
            } as ToolResultPart,
          ],
        } satisfies ToolModelMessage;
      default:
        throw new Error(`Unknown message role: ${msg["role"]}`);
    }
  });
}

function convertToGamebookMessages(messages: AIMessage[]): Message[] {
  const result: Message[] = [];

  for (const msg of messages) {
    switch (msg.role) {
      case "system":
        result.push({ role: "system", text: msg.content });
        break;
      case "user":
        for (const chunk of msg.content) {
          if (typeof chunk === "string") {
            result.push({ role: "user", text: chunk });
          } else if (chunk.type === "text") {
            result.push({ role: "user", text: chunk.text });
          } else {
            throw new Error(
              `Unknown user message chunk type: ${chunk["type"]}`,
            );
          }
        }
        break;
      case "assistant":
        for (const chunk of msg.content) {
          if (typeof chunk === "string") {
            result.push({ role: "assistant", text: chunk });
          } else if (chunk.type === "text") {
            result.push({ role: "assistant", text: chunk.text });
          } else if (chunk.type === "tool-call") {
            result.push({
              role: "assistant",
              toolCall: {
                id: chunk.toolCallId,
                name: chunk.toolName,
                input: chunk.input as Record<string, unknown>,
              },
            });
          } else {
            throw new Error(
              `Unknown assistant message chunk type: ${chunk["type"]}`,
            );
          }
        }
        break;
      case "tool":
        for (const content of msg.content) {
          // tool-approval は利用しないので無視する。
          if (content.type === "tool-approval-response") {
            continue;
          }
          // json 以外のタイプも利用しないので無視する。
          if (content.output.type !== "json") {
            continue;
          }
          result.push({
            role: "tool",
            toolResult: {
              id: content.toolCallId,
              name: content.toolName,
              output: content.output.value as Record<string, unknown>,
            },
          });
        }
        break;
      default:
        throw new Error(`Unknown AI message role: ${msg["role"]}`);
    }
  }

  return result;
}

export async function genObj<T extends z.ZodTypeAny>(
  messages: Message[],
  schema: T,
): Promise<z.infer<T>> {
  const { output } = await generateText({
    model: anthropic("claude-haiku-4-5"),
    messages: convertToAIMessages(messages),
    output: Output.object({
      schema: schema,
    }),
  });

  return schema.parse(output);
}

export interface Story {
  title: string;
  scenario: string;
  location: string;
  gameTime: string;
  goal: string;
  choices?: string[];
}

/**
 * プレイヤーの入力に基づいて物語を生成する。
 *
 * @param prompt プレイヤーの入力。世界観設定、プレイヤーの設定など。
 */
export function genStory(prompt: string): Promise<Story> {
  return genObj(
    [
      {
        role: "system",
        text: [
          `あなたは優秀なRPGゲームのシナリオライターです。プレイヤーからの要望に基づいて、魅力的なRPGゲームのシナリオを作成してください。`,
          `シナリオはプレイヤーがゲームの世界に没入できるように、詳細で具体的に描写してください。`,
          `ゲームのイントロダクションを描写して、プレイヤーに最初の行動を質問してください。`,
          `文章はゲームブックや小説のようなスタイルで魅力的かつ詳細に書いてください。無関係なテキストや業務連絡は含めないでください。`,
          `もしもプレイヤーが自分の名前や設定をまだ決めていない場合は、シナリオの中でそれらを決めるように促してください。ゲームの世界観や雰囲気に合わせて、「ゲーム内の登場人物に質問される」「女神から質問される」など、自然な形で名前やプロフィールを聞き出してください。`,
          `選択肢は提示せず、プレイヤーが自由に行動を決められるようにしてください。`,
          `出力はJSON形式で、"title"に魅力的なゲームのタイトルを、"scenario"にシナリオ本文を、"location"にゲーム開始時点での場所の名前（例: "深い森の中", "街の入口"）、"gameTime"にゲーム開始時点でのゲーム内時間（例: "1日目の朝", "1970年1月1日の昼下がり"）、"goal"にゲームの最終的な目標（例: "魔王を倒す", "迷宮を脱出する"）、を含めてください。`,
          `プレイヤーの名前や設定が十分揃っている場合は、出力に "choices" フィールドを追加して、プレイヤーの最初の行動の選択肢を提示することもできます。choicesの設定は任意です。（例: ["周囲を探索して情報を集める。", "音がした方へ行ってみる。", "老人に詳しい話を聞く。"]）`,
        ].join("\n"),
      },
      {
        role: "user",
        text: prompt,
      },
    ],
    z.object({
      title: z.string().min(1).max(20),
      scenario: z.string(),
      location: z.string(),
      gameTime: z.string(),
      goal: z.string(),
      choices: z.array(z.string()).optional(),
    }),
  );
}

export function genText(
  messages: Message[],
  onFinish: (messages: Message[]) => void,
  options?: {
    tools?: ToolSet;
    stopWhen?: Parameters<typeof streamText>[0]["stopWhen"];
  },
): ReadableStream<ChunkedMessage> {
  const stream = streamText({
    model: anthropic("claude-haiku-4-5"),
    messages: convertToAIMessages(messages),
    ...options,
    onFinish({ response }) {
      onFinish(convertToGamebookMessages(response.messages));
    },
  });

  const iter = stream.fullStream[Symbol.asyncIterator]();

  let currentMessage = uuidv7();

  return new ReadableStream<ChunkedMessage>({
    async pull(controller) {
      while (true) {
        const { value: chunk, done } = await iter.next();
        if (done) {
          controller.close();
          return;
        }
        switch (chunk.type) {
          case "text-start":
            currentMessage = uuidv7();
            break;
          case "text-delta":
            controller.enqueue({
              id: currentMessage,
              role: "assistant",
              delta: { text: chunk.text },
            });
            return;
          case "tool-call":
            currentMessage = uuidv7();
            controller.enqueue({
              id: currentMessage,
              role: "assistant",
              toolCall: {
                id: chunk.toolCallId,
                name: chunk.toolName,
                input: chunk.input,
              },
            });
            return;
          case "tool-result":
            currentMessage = uuidv7();
            controller.enqueue({
              id: currentMessage,
              role: "tool",
              toolResult: {
                id: chunk.toolCallId,
                name: chunk.toolName,
                output: chunk.output,
              },
            });
            return;
        }
      }
    },
  });
}

/**
 * プレイヤーの入力に従って物語を生成する。
 * 時間や場所、ゴールの変更もこのナレーターが担当する。
 */
export async function genNarrative(
  session: Session,
): Promise<ReadableStream<ChunkedMessage>> {
  const metadata = await session.getMetadata();
  const messages = await session.listMessages();

  return genText(
    [
      {
        role: "system",
        text: [
          `あなたはTRPGのゲームマスターです。プレイヤーの行動に基づいて、物語を進行させてください。`,
          `プレイヤーの行動に応じて、場所や時間、最終目標が変わることがあります。物語の中で場所や時間が変わった場合は、必ずツールを使ってセッションの状態を更新してください。`,
          `文章はゲームブックや小説のようなスタイルで魅力的かつ詳細に書いてください。無関係なテキストや業務連絡は含めないでください。`,
          `ストーリーは短い文章で少しずつ進めてください。プレイヤーキャラクターの行動は必ずプレイヤー自身に選ばせてください。長い文章で一方的に物語を進めたり、プレイヤーの意思に反してキャラクターを勝手に行動させたりしないでください。`,
          `交渉、戦闘、探索などの重要な行動が発生した場合は、必ず diceRoll ツールで成功判定を行ってください。`,
          `場所を移動したときや時間が変わったときは、速やかに changeScene ツールを使って現在の場所と時間を更新してください。メッセージの途中であっても、必ず場面転換する箇所でツールを呼び出すようにしてください。`,
          ``,
          `下記は現在のセッションの状態です。更新が必要なときは、必ず changeScene または updateGoal で更新してください。`,
          `現在の場所: ${metadata.location}`,
          `現在の時間: ${metadata.gameTime}`,
          `最終目標: ${metadata.goal}`,
        ].join("\n"),
      },
      ...messages,
    ],
    async (newMessages) => {
      await session.addMessage(...newMessages);
    },
    {
      tools: {
        diceRoll: tool({
          description:
            "成功判定や確立判定を行って行動の結果を決めます。1d100のダイスを使って、指定された値よりも小さいか等しい場合に成功とします。目標値には行動者の能力のほか、状況の有利不利などを反映させてください。",
          inputSchema: z.object({
            action: z
              .string()
              .describe(
                `成功判定の内容の説明（例: "敵Aに対する攻撃", "宝箱の鍵開け", "商人の説得"）`,
              ),
            threshold: z
              .number()
              .min(1)
              .max(100)
              .describe("成功判定の目標値（1から100の間の整数）"),
          }),
          strict: true,
          async execute({ action, threshold }) {
            const rollResult = Math.floor(Math.random() * 100) + 1;
            return {
              action,
              threshold,
              rollResult,
              success: rollResult <= threshold,
              hint: `ダイスロールの結果をユーザーに表示しました。結果に基づいて物語を進めてください。`,
            };
          },
        }),
        changeScene: tool({
          description:
            "場所や時間を変更します。物語の中で別の場所に移動したり、時間を経過させたり巻き戻したりするときに必ず呼び出してください。",
          inputSchema: z.object({
            location: z
              .string()
              .describe(
                `新しい場所の名前（例: "2日目の夕方", "1982年8月10日の深夜"）`,
              ),
            gameTime: z
              .string()
              .describe(
                `新しいゲーム内時間（例: "深い森にある巨木の下", "街の中央広場の端"）`,
              ),
          }),
          strict: true,
          async execute({ location, gameTime }) {
            try {
              await session.setScene(location, gameTime);
            } catch (error) {
              return {
                error: `場所と時間の更新に失敗しました: ${(error as Error).message}`,
              };
            }
            return {
              oldLocation: metadata.location,
              oldGameTime: metadata.gameTime,
              newLocation: location,
              newGameTime: gameTime,
            };
          },
        }),
        updateGoal: tool({
          description:
            "セッションの最終目標を更新します。物語の中で最終目標が変わった場合に必ず呼び出してください。",
          inputSchema: z.object({
            goal: z.string().describe("新しい最終目標の説明"),
          }),
          strict: true,
          async execute({ goal }) {
            try {
              await session.setGoal(goal);
            } catch (error) {
              return {
                error: `最終目標の更新に失敗しました: ${(error as Error).message}`,
              };
            }
            return {
              oldGoal: metadata.goal,
              newGoal: goal,
            };
          },
        }),
        showPrompt: tool({
          description:
            "物語の出力を一時停止して、プレイヤーに次の行動を決めてもらいます。省略した場合は、プレイヤーは自由に行動を決めます。このツールを使うときは、メッセージ内では選択肢を提示しないでください。二重に選択肢が表示されてしまいます。",
          inputSchema: z.object({
            choices: z
              .string()
              .describe(
                "プレイヤーに提示する選択肢のリスト。改行区切りで、1行につき1つの選択肢を記載してください。",
              ),
          }),
          strict: true,
          async execute({ choices }) {
            const cs = choices
              .split("\n")
              .map((c) => c.trim())
              .filter((c) => c.length > 0);
            return {
              choices: cs,
              hint:
                cs.length > 0
                  ? `選択肢をプレイヤーに提示しました。`
                  : `プレイヤーに行動を決めてもらいます。`,
            };
          },
        }),
      },
      stopWhen: [stepCountIs(10), hasToolCall("showPrompt")],
    },
  );
}
