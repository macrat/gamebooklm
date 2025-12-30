import { type NextRequest, NextResponse } from "next/server";
import { genObj } from "@/lib/ai";
import { z } from "zod";

import { defaultDB } from "@/lib/db";

/**
 * ユーザーからのシナリオの希望を `prompt` として受け取り、新しいセッションを作成する。
 */
export async function POST(req: NextRequest) {
  const { prompt } = await req.json();

  if (!prompt) {
    return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
  }

  const scenario = await genObj(
    [
      {
        role: "system",
        text: [
          `あなたは優秀なRPGゲームのシナリオライターです。プレイヤーからの要望に基づいて、魅力的なRPGゲームのシナリオを作成してください。`,
          `シナリオはプレイヤーがゲームの世界に没入できるように、詳細で具体的に描写してください。`,
          `ゲームのイントロダクションを描写して、プレイヤーに最初の行動を質問してください。`,
          `文章はゲームブックや小説のようなスタイルで書いてください。無関係なテキストや業務連絡は含めないでください。`,
          `もしもプレイヤーが自分の名前や設定をまだ決めていない場合は、シナリオの中でそれらを決めるように促してください。ゲームの世界観や雰囲気に合わせて、「ゲーム内の登場人物に質問される」「女神から質問される」など、自然な形で名前やプロフィールを聞き出してください。`,
          `出力はJSON形式で、"title"に魅力的なゲームのタイトルを、"scenario"にシナリオ本文を、"location"にゲーム開始時点での場所の名前（例: "深い森の中", "街の入口"）、"game_time"にゲーム開始時点でのゲーム内時間（例: "1日目の朝", "1970年1月1日の昼下がり"）、"goal"にゲームの最終的な目標（例: "魔王を倒す", "迷宮を脱出する"）、を含めてください。`,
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
      game_time: z.string(),
      goal: z.string(),
    }),
  );

  const db = await defaultDB();
  const session = await db.createSession(
    scenario.title,
    scenario.location,
    scenario.game_time,
    scenario.goal,
  );

  await session.addMessage(
    {
      role: "user",
      text: prompt,
    },
    {
      role: "assistant",
      text: scenario.scenario,
    },
  );

  const metadata = await session.getMetadata();
  return NextResponse.json({ ...metadata, ...scenario });
}
