import { NextResponse } from "next/server";
import {
  areObservationIdsActive,
  addObservations,
  createGeneration,
  getSession,
  readEntity,
  removeObservations,
  updateObservations,
} from "@/lib/db/queries";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const sessionId = body?.sessionId as string | undefined;
    const entityUuid = body?.entityUuid as string | undefined;
    const observations = (body?.observations as string[] | undefined) ?? [];

    if (!sessionId || !entityUuid || observations.length === 0) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    // セッションIDの誤りは入力ミスとして扱い、404でUI側が扱えるようにする。
    const session = getSession(sessionId);
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    // 存在しないEntityに観察を紐付けると整合性が崩れるため、事前に404で止める。
    if (!readEntity(sessionId, session.current_generation_id, entityUuid)) {
      return NextResponse.json({ error: "Entity not found" }, { status: 404 });
    }

    const generationId = createGeneration(sessionId, "add-observations");
    addObservations(sessionId, generationId, entityUuid, observations);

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
    const observationIds = (body?.observationIds as number[] | undefined) ?? [];

    if (!sessionId || observationIds.length === 0) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    // セッション不存在なら削除処理を止め、誤って500になるのを防ぐ。
    const session = getSession(sessionId);
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    // 観察IDの存在を先に確認し、誤IDで世代が進行しないようにする。
    if (
      !areObservationIdsActive(sessionId, session.current_generation_id, observationIds)
    ) {
      return NextResponse.json({ error: "Observation not found" }, { status: 404 });
    }

    const generationId = createGeneration(sessionId, "remove-observations");
    removeObservations(sessionId, generationId, observationIds);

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
      (body?.updates as Array<{ id: number; content: string }> | undefined) ?? [];

    if (!sessionId || updates.length === 0) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    // セッションが無い場合は世代を進めずに404で返し、UIでのエラー処理を統一する。
    const session = getSession(sessionId);
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    // 観察IDの妥当性を事前確認し、例外で500になる経路を排除する。
    if (
      !areObservationIdsActive(
        sessionId,
        session.current_generation_id,
        updates.map((update) => update.id)
      )
    ) {
      return NextResponse.json({ error: "Observation not found" }, { status: 404 });
    }

    // 世代単位で更新を記録し、巻き戻しで過去の観察内容を復元できるようにする。
    const generationId = createGeneration(sessionId, "update-observations");
    updateObservations(sessionId, generationId, updates);

    return NextResponse.json({ generationId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
