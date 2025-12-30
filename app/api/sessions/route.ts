import { type NextRequest, NextResponse } from "next/server";
import { genStory } from "@/lib/ai";

import { defaultDB } from "@/lib/db";

/**
 * ユーザーからのシナリオの希望を `prompt` として受け取り、新しいセッションを作成する。
 */
export async function POST(req: NextRequest) {
  const { prompt } = await req.json();

  if (!prompt) {
    return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
  }

  const scenario = await genStory(prompt);

  const db = await defaultDB();
  const session = await db.createSession(
    scenario.title,
    scenario.location,
    scenario.gameTime,
    scenario.goal,
  );

  await session.addMessage(
    {
      role: "user",
      text: prompt,
    },
    {
      role: "assistant",
      toolCall: {
        id: "initial_scene",
        name: "changeScene",
        input: {
          location: scenario.location,
          gameTime: scenario.gameTime,
        },
      },
    },
    {
      role: "tool",
      toolResult: {
        id: "initial_scene",
        name: "changeScene",
        output: {
          newLocation: scenario.location,
          newGameTime: scenario.gameTime,
        },
      },
    },
    {
      role: "assistant",
      text: scenario.scenario,
    },
    {
      role: "assistant",
      toolCall: {
        id: "initial_goal",
        name: "updateGoal",
        input: {
          goal: scenario.goal,
        },
      },
    },
    {
      role: "tool",
      toolResult: {
        id: "initial_goal",
        name: "updateGoal",
        output: {
          newGoal: scenario.goal,
        },
      },
    },
  );

  if (scenario.choices && scenario.choices.length > 0) {
    await session.addMessage(
      {
        role: "assistant",
        toolCall: {
          id: "initial_choices",
          name: "showPrompt",
          input: {
            choices: scenario.choices.join("\n"),
          },
        },
      },
      {
        role: "tool",
        toolResult: {
          id: "initial_choices",
          name: "showPrompt",
          output: {
            choices: scenario.choices,
            hint: "選択肢をプレイヤーに提示しました。",
          },
        },
      },
    );
  }

  const metadata = await session.getMetadata();
  return NextResponse.json({ ...metadata, ...scenario });
}
