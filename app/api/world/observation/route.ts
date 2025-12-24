import { NextResponse } from "next/server";
import {
  addObservations,
  createGeneration,
  removeObservations,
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

    const generationId = createGeneration(sessionId, "remove-observations");
    removeObservations(sessionId, generationId, observationIds);

    return NextResponse.json({ generationId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
