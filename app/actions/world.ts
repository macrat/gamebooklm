"use server";

import { revalidatePath } from "next/cache";
import {
  addObservations,
  createEntity,
  createGeneration,
  createRelation,
  deleteEntity,
  deleteRelation,
  removeObservations,
  renameEntity,
} from "@/lib/db/queries";

export async function createEntityAction(
  sessionId: string,
  name: string,
  observations: string[]
) {
  const generationId = createGeneration(sessionId, "create-entity");
  const uuid = createEntity(sessionId, generationId, name, observations);
  revalidatePath(`/session/${sessionId}`);
  return { generationId, uuid };
}

export async function renameEntityAction(
  sessionId: string,
  entityUuid: string,
  name: string
) {
  const generationId = createGeneration(sessionId, "rename-entity");
  renameEntity(sessionId, generationId, entityUuid, name);
  revalidatePath(`/session/${sessionId}`);
  return { generationId };
}

export async function deleteEntityAction(sessionId: string, entityUuid: string) {
  const generationId = createGeneration(sessionId, "delete-entity");
  deleteEntity(sessionId, generationId, entityUuid);
  revalidatePath(`/session/${sessionId}`);
  return { generationId };
}

export async function addObservationsAction(
  sessionId: string,
  entityUuid: string,
  observations: string[]
) {
  const generationId = createGeneration(sessionId, "add-observations");
  addObservations(sessionId, generationId, entityUuid, observations);
  revalidatePath(`/session/${sessionId}`);
  return { generationId };
}

export async function removeObservationsAction(
  sessionId: string,
  observationIds: number[]
) {
  const generationId = createGeneration(sessionId, "remove-observations");
  removeObservations(sessionId, generationId, observationIds);
  revalidatePath(`/session/${sessionId}`);
  return { generationId };
}

export async function createRelationAction(
  sessionId: string,
  fromEntityUuid: string,
  toEntityUuid: string,
  relation: string
) {
  const generationId = createGeneration(sessionId, "create-relation");
  const relationId = createRelation(
    sessionId,
    generationId,
    fromEntityUuid,
    toEntityUuid,
    relation
  );
  revalidatePath(`/session/${sessionId}`);
  return { generationId, relationId };
}

export async function deleteRelationAction(
  sessionId: string,
  relationId: number
) {
  const generationId = createGeneration(sessionId, "delete-relation");
  deleteRelation(sessionId, generationId, relationId);
  revalidatePath(`/session/${sessionId}`);
  return { generationId };
}
