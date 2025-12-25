"use server";

import { revalidatePath } from "next/cache";
import {
  addObservations as addObservationsRecord,
  createEntity as createEntityRecord,
  createGeneration,
  createRelation as createRelationRecord,
  deleteEntity as deleteEntityRecord,
  deleteRelation as deleteRelationRecord,
  removeObservations as removeObservationsRecord,
  renameEntity as renameEntityRecord,
} from "@/lib/db/queries";

// ワールド操作のServer Action名を短く統一し、UI側の呼び出しを簡潔にする。
export async function createEntity(
  sessionId: string,
  name: string,
  observations: string[]
) {
  const generationId = createGeneration(sessionId, "create-entity");
  const uuid = createEntityRecord(sessionId, generationId, name, observations);
  revalidatePath(`/session/${sessionId}`);
  return { generationId, uuid };
}

export async function renameEntity(
  sessionId: string,
  entityUuid: string,
  name: string
) {
  const generationId = createGeneration(sessionId, "rename-entity");
  renameEntityRecord(sessionId, generationId, entityUuid, name);
  revalidatePath(`/session/${sessionId}`);
  return { generationId };
}

export async function deleteEntity(sessionId: string, entityUuid: string) {
  const generationId = createGeneration(sessionId, "delete-entity");
  deleteEntityRecord(sessionId, generationId, entityUuid);
  revalidatePath(`/session/${sessionId}`);
  return { generationId };
}

export async function addObservations(
  sessionId: string,
  entityUuid: string,
  observations: string[]
) {
  const generationId = createGeneration(sessionId, "add-observations");
  addObservationsRecord(sessionId, generationId, entityUuid, observations);
  revalidatePath(`/session/${sessionId}`);
  return { generationId };
}

export async function removeObservations(
  sessionId: string,
  observationIds: number[]
) {
  const generationId = createGeneration(sessionId, "remove-observations");
  removeObservationsRecord(sessionId, generationId, observationIds);
  revalidatePath(`/session/${sessionId}`);
  return { generationId };
}

export async function createRelation(
  sessionId: string,
  fromEntityUuid: string,
  toEntityUuid: string,
  relation: string
) {
  const generationId = createGeneration(sessionId, "create-relation");
  const relationId = createRelationRecord(
    sessionId,
    generationId,
    fromEntityUuid,
    toEntityUuid,
    relation
  );
  revalidatePath(`/session/${sessionId}`);
  return { generationId, relationId };
}

export async function deleteRelation(
  sessionId: string,
  relationId: number
) {
  const generationId = createGeneration(sessionId, "delete-relation");
  deleteRelationRecord(sessionId, generationId, relationId);
  revalidatePath(`/session/${sessionId}`);
  return { generationId };
}
