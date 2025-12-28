import { NextResponse } from "next/server";
import {
  addObservations,
  createEntity,
  createGeneration,
  deleteEntity,
  getSession,
  readEntity,
  renameEntity,
} from "@/lib/db/queries";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const sessionId = body?.sessionId as string | undefined;
    const name = body?.name as string | undefined;
    const observations = (body?.observations as string[] | undefined) ?? [];

    if (!sessionId || !name || !name.trim()) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    // セッションIDが無効な場合はクライアントの誤入力なので404で通知し、500誤判定を避ける。
    const session = getSession(sessionId);
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    // 同名Entityは参照の混乱を招くため、作成前に存在確認して409で明示する。
    if (readEntity(sessionId, session.current_generation_id, name.trim())) {
      return NextResponse.json({ error: "Entity already exists" }, { status: 409 });
    }

    const generationId = createGeneration(sessionId, "create-entity");
    const uuid = createEntity(sessionId, generationId, name.trim(), observations);
    return NextResponse.json({ generationId, uuid });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const sessionId = body?.sessionId as string | undefined;
    const entityUuid = body?.entityUuid as string | undefined;
    const name = body?.name as string | undefined;
    const observations = (body?.observations as string[] | undefined) ?? [];

    if (!sessionId || !entityUuid) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    // セッションが存在しない場合は更新処理に進まず、UI側で扱いやすい404を返す。
    const session = getSession(sessionId);
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    // Entityが存在しない場合は世代更新を避け、誤操作として404を返す。
    if (!readEntity(sessionId, session.current_generation_id, entityUuid)) {
      return NextResponse.json({ error: "Entity not found" }, { status: 404 });
    }

    const generationId = createGeneration(sessionId, "update-entity");

    if (name && name.trim()) {
      renameEntity(sessionId, generationId, entityUuid, name.trim());
    }
    if (observations.length > 0) {
      addObservations(sessionId, generationId, entityUuid, observations);
    }

    return NextResponse.json({ generationId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const sessionId = body?.sessionId as string | undefined;
    const entityUuid = body?.entityUuid as string | undefined;

    if (!sessionId || !entityUuid) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    // 誤ったセッションIDでの削除要求は404で返し、世代更新が走らないようにする。
    const session = getSession(sessionId);
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    // 削除対象が無い場合は世代を進めずに404で通知する。
    if (!readEntity(sessionId, session.current_generation_id, entityUuid)) {
      return NextResponse.json({ error: "Entity not found" }, { status: 404 });
    }

    const generationId = createGeneration(sessionId, "delete-entity");
    deleteEntity(sessionId, generationId, entityUuid);

    return NextResponse.json({ generationId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
