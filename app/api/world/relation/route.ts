import { NextResponse } from "next/server";
import {
  createGeneration,
  createRelation,
  deleteRelation,
  getSession,
  readEntity,
  readRelation,
  updateRelations,
} from "@/lib/db/queries";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const sessionId = body?.sessionId as string | undefined;
    const fromEntityUuid = body?.fromEntityUuid as string | undefined;
    const toEntityUuid = body?.toEntityUuid as string | undefined;
    const relation = body?.relation as string | undefined;

    if (!sessionId || !fromEntityUuid || !toEntityUuid || !relation) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const trimmedRelation = relation.trim();
    // 空白だけのRelationは意味を持たないため、入力ミスとして400で返す。
    if (!trimmedRelation) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    // セッションID誤指定は404で扱い、サーバー内部エラーと区別する。
    const session = getSession(sessionId);
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    // Relation作成時に存在しないEntityを参照させないことで、ワールドの整合性を守る。
    if (
      !readEntity(sessionId, session.current_generation_id, fromEntityUuid) ||
      !readEntity(sessionId, session.current_generation_id, toEntityUuid)
    ) {
      return NextResponse.json({ error: "Entity not found" }, { status: 404 });
    }

    const generationId = createGeneration(sessionId, "create-relation");
    const relationId = createRelation(
      sessionId,
      generationId,
      fromEntityUuid,
      toEntityUuid,
      trimmedRelation
    );

    return NextResponse.json({ generationId, relationId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const sessionId = body?.sessionId as string | undefined;
    const relationId = Number(body?.relationId);

    if (!sessionId || !Number.isFinite(relationId)) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    // セッションが無い場合は削除処理を実行せず、404で返してUIのエラー処理を揃える。
    const session = getSession(sessionId);
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    // 存在しないRelationの削除は世代更新せず404で通知する。
    if (!readRelation(sessionId, session.current_generation_id, relationId)) {
      return NextResponse.json({ error: "Relation not found" }, { status: 404 });
    }

    const generationId = createGeneration(sessionId, "delete-relation");
    deleteRelation(sessionId, generationId, relationId);

    return NextResponse.json({ generationId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const sessionId = body?.sessionId as string | undefined;
    const updates =
      (body?.updates as
        | Array<{
            id: number;
            fromEntityUuid: string;
            toEntityUuid: string;
            relation: string;
          }>
        | undefined) ?? [];

    if (!sessionId || updates.length === 0) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    // セッション不存在の更新は世代を進めないように404で返す。
    const session = getSession(sessionId);
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    // 更新対象Relationが欠けている場合は、例外ではなく404で返して世代更新を避ける。
    if (
      updates.some(
        (update) => !readRelation(sessionId, session.current_generation_id, update.id)
      )
    ) {
      return NextResponse.json({ error: "Relation not found" }, { status: 404 });
    }

    // 参照先Entityが存在しない更新は整合性を壊すため、事前に404で止める。
    if (
      updates.some(
        (update) =>
          !readEntity(sessionId, session.current_generation_id, update.fromEntityUuid) ||
          !readEntity(sessionId, session.current_generation_id, update.toEntityUuid)
      )
    ) {
      return NextResponse.json({ error: "Entity not found" }, { status: 404 });
    }

    // 差分更新でRelation履歴を保持し、巻き戻し時に過去の関係を復元できるようにする。
    const generationId = createGeneration(sessionId, "update-relations");
    updateRelations(sessionId, generationId, updates);

    return NextResponse.json({ generationId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
