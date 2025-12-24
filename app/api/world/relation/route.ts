import { NextResponse } from "next/server";
import {
  createGeneration,
  createRelation,
  deleteRelation,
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

    const generationId = createGeneration(sessionId, "create-relation");
    const relationId = createRelation(
      sessionId,
      generationId,
      fromEntityUuid,
      toEntityUuid,
      relation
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

    const generationId = createGeneration(sessionId, "delete-relation");
    deleteRelation(sessionId, generationId, relationId);

    return NextResponse.json({ generationId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
