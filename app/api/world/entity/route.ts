import { NextResponse } from "next/server";
import {
  addObservations,
  createEntity,
  createGeneration,
  deleteEntity,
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

    const generationId = createGeneration(sessionId, "delete-entity");
    deleteEntity(sessionId, generationId, entityUuid);

    return NextResponse.json({ generationId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
