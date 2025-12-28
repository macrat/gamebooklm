"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type {
  EntityView,
  RelationRecord,
  SceneRecord,
  TaskRecord,
} from "@/lib/types/models";

type WorldPanelProps = {
  sessionId: string;
  entities: EntityView[];
  relations: RelationRecord[];
  tasks: TaskRecord[];
  scene: SceneRecord | null;
};

export default function WorldPanel({
  sessionId,
  entities,
  relations,
  tasks,
  scene,
}: WorldPanelProps) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState(() => entities[0]?.uuid ?? "");
  const [newEntityName, setNewEntityName] = useState("");
  const [newEntityObs, setNewEntityObs] = useState("");
  const [renameValue, setRenameValue] = useState("");
  const [newObservation, setNewObservation] = useState("");
  const [editingObservationId, setEditingObservationId] = useState<number | null>(null);
  const [editingObservationValue, setEditingObservationValue] = useState("");
  const [relationFrom, setRelationFrom] = useState("");
  const [relationTo, setRelationTo] = useState("");
  const [relationText, setRelationText] = useState("");
  const [editingRelationId, setEditingRelationId] = useState<number | null>(null);
  const [editingRelationFrom, setEditingRelationFrom] = useState("");
  const [editingRelationTo, setEditingRelationTo] = useState("");
  const [editingRelationText, setEditingRelationText] = useState("");
  const [isWorking, setIsWorking] = useState(false);
  // Relationは2つ以上のEntityが必要なため、作成可否を明示して誤操作を防ぐ。
  const canCreateRelation = entities.length >= 2;

  // 外部データ更新時も選択状態を保ちつつ、useEffectでのsetState連鎖を避ける。
  const selectedEntity =
    entities.find((entity) => entity.uuid === selectedId) ?? entities[0] ?? null;
  const activeId = selectedEntity?.uuid ?? "";

  const nameMap = useMemo(() => {
    const map = new Map<string, string>();
    entities.forEach((entity) => map.set(entity.uuid, entity.name));
    return map;
  }, [entities]);

  const refresh = () => router.refresh();

  const runWithWorking = async (task: () => Promise<void>) => {
    // 非同期処理中は二重操作を防ぐため、状態を一時的にロックする。
    if (isWorking) return;
    setIsWorking(true);
    try {
      await task();
    } finally {
      setIsWorking(false);
    }
  };

  const createEntity = async () => {
    if (!newEntityName.trim()) return;
    const observations = newEntityObs
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    await runWithWorking(async () => {
      await fetch("/api/world/entity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          name: newEntityName.trim(),
          observations,
        }),
      });

      setNewEntityName("");
      setNewEntityObs("");
      refresh();
    });
  };

  const renameSelected = async () => {
    if (!selectedEntity || !renameValue.trim()) return;
    await runWithWorking(async () => {
      await fetch("/api/world/entity", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          entityUuid: selectedEntity.uuid,
          name: renameValue.trim(),
        }),
      });
      setRenameValue("");
      refresh();
    });
  };

  const deleteSelected = async () => {
    if (!selectedEntity) return;
    if (!confirm("このEntityを削除しますか？")) return;
    await runWithWorking(async () => {
      await fetch("/api/world/entity", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, entityUuid: selectedEntity.uuid }),
      });
      refresh();
    });
  };

  const addObservation = async () => {
    if (!selectedEntity || !newObservation.trim()) return;
    await runWithWorking(async () => {
      await fetch("/api/world/observation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          entityUuid: selectedEntity.uuid,
          observations: [newObservation.trim()],
        }),
      });
      setNewObservation("");
      refresh();
    });
  };

  const removeObservation = async (observationId: number) => {
    await runWithWorking(async () => {
      await fetch("/api/world/observation", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, observationIds: [observationId] }),
      });
      refresh();
    });
  };

  const startObservationEdit = (observationId: number, content: string) => {
    // 編集対象の観察を明示しておくことで、誤更新を避けながら内容を差し替えられるようにする。
    setEditingObservationId(observationId);
    setEditingObservationValue(content);
  };

  const cancelObservationEdit = () => {
    setEditingObservationId(null);
    setEditingObservationValue("");
  };

  const updateObservation = async () => {
    if (!selectedEntity || editingObservationId === null) return;
    if (!editingObservationValue.trim()) return;
    await runWithWorking(async () => {
      await fetch("/api/world/observation", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          updates: [
            {
              id: editingObservationId,
              content: editingObservationValue.trim(),
            },
          ],
        }),
      });
      cancelObservationEdit();
      refresh();
    });
  };

  const createRelation = async () => {
    if (!relationFrom || !relationTo || !relationText.trim()) return;
    await runWithWorking(async () => {
      await fetch("/api/world/relation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          fromEntityUuid: relationFrom,
          toEntityUuid: relationTo,
          relation: relationText.trim(),
        }),
      });
      setRelationFrom("");
      setRelationTo("");
      setRelationText("");
      refresh();
    });
  };

  const deleteRelation = async (relationId: number) => {
    await runWithWorking(async () => {
      await fetch("/api/world/relation", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, relationId }),
      });
      refresh();
    });
  };

  const startRelationEdit = (relation: RelationRecord) => {
    // Relationの編集対象を固定し、誤操作で別の関係を更新しないようにする。
    setEditingRelationId(relation.id);
    setEditingRelationFrom(relation.from_entity_uuid);
    setEditingRelationTo(relation.to_entity_uuid);
    setEditingRelationText(relation.relation);
  };

  const cancelRelationEdit = () => {
    setEditingRelationId(null);
    setEditingRelationFrom("");
    setEditingRelationTo("");
    setEditingRelationText("");
  };

  const updateRelation = async () => {
    if (editingRelationId === null) return;
    if (!editingRelationFrom || !editingRelationTo || !editingRelationText.trim()) return;
    await runWithWorking(async () => {
      await fetch("/api/world/relation", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          updates: [
            {
              id: editingRelationId,
              fromEntityUuid: editingRelationFrom,
              toEntityUuid: editingRelationTo,
              relation: editingRelationText.trim(),
            },
          ],
        }),
      });
      cancelRelationEdit();
      refresh();
    });
  };

  return (
    <div className="space-y-4">
      {isWorking ? (
        <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
          更新中...
        </div>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <aside className="rounded-3xl border border-[var(--border)] bg-[var(--surface-strong)] p-4">
          <p className="text-xs uppercase tracking-[0.3em] text-[var(--accent)]">
            Entities
          </p>
          <div className="mt-4 flex flex-col gap-2">
            {/* アクティブ強調色でも読みやすいように文字色の対比を揃える。 */}
            {entities.length === 0 ? (
              <p className="text-sm text-[var(--accent)]">
                まだEntityがありません。下のフォームから追加してください。
              </p>
            ) : (
              entities.map((entity) => (
                <button
                  key={entity.uuid}
                  type="button"
                  onClick={() => setSelectedId(entity.uuid)}
                  disabled={isWorking}
                  className={`rounded-2xl px-3 py-2 text-left text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    activeId === entity.uuid
                      ? "bg-[var(--accent-strong)] text-[var(--accent-contrast)]"
                      : "border border-[var(--border)] text-[var(--foreground)]"
                  }`}
                >
                  {entity.name}
                </button>
              ))
            )}
          </div>

          <div className="mt-6 space-y-3">
            <p className="text-xs uppercase tracking-[0.3em] text-[var(--accent)]">
              新規Entity
            </p>
            <input
              value={newEntityName}
              onChange={(event) => setNewEntityName(event.target.value)}
              disabled={isWorking}
              className="w-full rounded-xl border border-[var(--border)] bg-white/70 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
              placeholder="Entity名"
            />
            <textarea
              value={newEntityObs}
              onChange={(event) => setNewEntityObs(event.target.value)}
              disabled={isWorking}
              className="h-20 w-full rounded-xl border border-[var(--border)] bg-white/70 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
              placeholder="観察内容 (複数行)"
            />
            <button
              type="button"
              onClick={createEntity}
              aria-label="Entity追加"
              disabled={isWorking}
              className="w-full rounded-full bg-[var(--accent-strong)] px-4 py-2 text-sm font-semibold text-[var(--accent-contrast)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              追加
            </button>
          </div>
        </aside>

        <section className="space-y-6">
          <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <p className="text-xs uppercase tracking-[0.3em] text-[var(--accent)]">
              Detail
            </p>
            {selectedEntity ? (
              <div className="mt-4 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-2xl font-semibold text-[var(--accent-strong)]">
                    {selectedEntity.name}
                  </h3>
                  <button
                    type="button"
                    onClick={deleteSelected}
                    disabled={isWorking}
                    className="rounded-full border border-red-300 px-3 py-1 text-xs font-semibold text-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    削除
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <input
                    value={renameValue}
                    onChange={(event) => setRenameValue(event.target.value)}
                    disabled={isWorking}
                    className="flex-1 rounded-xl border border-[var(--border)] bg-white/70 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                    placeholder="新しい名前"
                  />
                  <button
                    type="button"
                    onClick={renameSelected}
                    disabled={isWorking}
                    className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    リネーム
                  </button>
                </div>

                <div className="space-y-2">
                  <p className="text-sm font-semibold text-[var(--accent)]">観察内容</p>
                  <ul className="space-y-2">
                    {selectedEntity.observations.map((obs) => (
                      <li
                        key={obs.id}
                        className="rounded-2xl border border-[var(--border)] bg-white/70 px-3 py-2 text-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          {editingObservationId === obs.id ? (
                            <div className="flex w-full flex-col gap-2">
                              <textarea
                                value={editingObservationValue}
                                onChange={(event) =>
                                  setEditingObservationValue(event.target.value)
                                }
                                disabled={isWorking}
                                className="min-h-[72px] w-full rounded-xl border border-[var(--border)] bg-white/70 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                              />
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={updateObservation}
                                  disabled={isWorking}
                                  className="rounded-full bg-[var(--accent-strong)] px-3 py-1 text-xs font-semibold text-[var(--accent-contrast)] disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  保存
                                </button>
                                <button
                                  type="button"
                                  onClick={cancelObservationEdit}
                                  disabled={isWorking}
                                  className="rounded-full border border-[var(--border)] px-3 py-1 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  キャンセル
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <span className="whitespace-pre-wrap">{obs.content}</span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    startObservationEdit(obs.id, obs.content)
                                  }
                                  disabled={isWorking}
                                  className="text-xs font-semibold text-[var(--accent-strong)] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  編集
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeObservation(obs.id)}
                                  disabled={isWorking}
                                  className="text-xs font-semibold text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  削除
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex gap-2">
                  <input
                    value={newObservation}
                    onChange={(event) => setNewObservation(event.target.value)}
                    disabled={isWorking}
                    className="flex-1 rounded-xl border border-[var(--border)] bg-white/70 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                    placeholder="観察内容を追加"
                  />
                  <button
                    type="button"
                    onClick={addObservation}
                    disabled={isWorking}
                    className="rounded-full bg-[var(--accent-strong)] px-4 py-2 text-sm font-semibold text-[var(--accent-contrast)] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    追加
                  </button>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm text-[var(--accent)]">
                Entityがありません。左のフォームで追加すると詳細が表示されます。
              </p>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <p className="text-xs uppercase tracking-[0.3em] text-[var(--accent)]">
                Relations
              </p>
              <ul className="mt-3 space-y-2">
                {relations.length === 0 ? (
                  <li className="text-sm text-[var(--accent)]">
                    まだRelationがありません。下のフォームから追加できます。
                  </li>
                ) : (
                  relations.map((relation) => (
                    <li
                      key={relation.id}
                      className="rounded-2xl border border-[var(--border)] bg-white/70 px-3 py-2 text-sm"
                    >
                      <div className="flex items-start justify-between gap-2">
                        {editingRelationId === relation.id ? (
                          <div className="flex w-full flex-col gap-2">
                            <select
                              value={editingRelationFrom}
                              onChange={(event) =>
                                setEditingRelationFrom(event.target.value)
                              }
                              aria-label="From"
                              disabled={isWorking}
                              className="rounded-xl border border-[var(--border)] bg-white/70 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              <option value="">From</option>
                              {entities.map((entity) => (
                                <option key={entity.uuid} value={entity.uuid}>
                                  {entity.name}
                                </option>
                              ))}
                            </select>
                            <select
                              value={editingRelationTo}
                              onChange={(event) =>
                                setEditingRelationTo(event.target.value)
                              }
                              aria-label="To"
                              disabled={isWorking}
                              className="rounded-xl border border-[var(--border)] bg-white/70 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              <option value="">To</option>
                              {entities.map((entity) => (
                                <option key={entity.uuid} value={entity.uuid}>
                                  {entity.name}
                                </option>
                              ))}
                            </select>
                            <input
                              value={editingRelationText}
                              onChange={(event) =>
                                setEditingRelationText(event.target.value)
                              }
                              disabled={isWorking}
                              className="rounded-xl border border-[var(--border)] bg-white/70 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                              placeholder="関係性"
                            />
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={updateRelation}
                                disabled={isWorking}
                                className="rounded-full bg-[var(--accent-strong)] px-3 py-1 text-xs font-semibold text-[var(--accent-contrast)] disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                保存
                              </button>
                              <button
                                type="button"
                                onClick={cancelRelationEdit}
                                disabled={isWorking}
                                className="rounded-full border border-[var(--border)] px-3 py-1 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                キャンセル
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <span>
                              {nameMap.get(relation.from_entity_uuid) ??
                                relation.from_entity_uuid}{" "}
                              →{" "}
                              {nameMap.get(relation.to_entity_uuid) ??
                                relation.to_entity_uuid}
                              : {relation.relation}
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => startRelationEdit(relation)}
                                disabled={isWorking}
                                className="text-xs font-semibold text-[var(--accent-strong)] disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                編集
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteRelation(relation.id)}
                                disabled={isWorking}
                                className="text-xs font-semibold text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                削除
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </li>
                  ))
                )}
              </ul>
              <div className="mt-4 flex flex-col gap-2">
                {!canCreateRelation ? (
                  <p className="text-xs text-[var(--accent)]">
                    Relationの作成にはEntityが2件以上必要です。
                  </p>
                ) : null}
                <select
                  value={relationFrom}
                  onChange={(event) => setRelationFrom(event.target.value)}
                  aria-label="From"
                  disabled={!canCreateRelation || isWorking}
                  className="rounded-xl border border-[var(--border)] bg-white/70 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="">From</option>
                  {entities.map((entity) => (
                    <option key={entity.uuid} value={entity.uuid}>
                      {entity.name}
                    </option>
                  ))}
                </select>
                <select
                  value={relationTo}
                  onChange={(event) => setRelationTo(event.target.value)}
                  aria-label="To"
                  disabled={!canCreateRelation || isWorking}
                  className="rounded-xl border border-[var(--border)] bg-white/70 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="">To</option>
                  {entities.map((entity) => (
                    <option key={entity.uuid} value={entity.uuid}>
                      {entity.name}
                    </option>
                  ))}
                </select>
                <input
                  value={relationText}
                  onChange={(event) => setRelationText(event.target.value)}
                  disabled={!canCreateRelation || isWorking}
                  className="rounded-xl border border-[var(--border)] bg-white/70 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                  placeholder="関係性"
                />
                <button
                  type="button"
                  onClick={createRelation}
                  aria-label="Relation追加"
                  disabled={!canCreateRelation || isWorking}
                  className="rounded-full bg-[var(--accent-strong)] px-4 py-2 text-sm font-semibold text-[var(--accent-contrast)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Relation追加
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <p className="text-xs uppercase tracking-[0.3em] text-[var(--accent)]">
                  Scene
                </p>
                {!scene ? (
                  <p className="mt-2 text-xs text-[var(--accent)]">
                    ストーリー進行に合わせて自動で更新されます。
                  </p>
                ) : null}
                <div className="mt-3 space-y-1 text-sm">
                  <p>日付: {scene?.in_game_date ?? "未設定"}</p>
                  <p>時間帯: {scene?.time_of_day ?? "未設定"}</p>
                  <p>場所: {scene?.location ?? "未設定"}</p>
                  <p className="text-xs text-[var(--accent)]">{scene?.notes ?? ""}</p>
                </div>
              </div>
              <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <p className="text-xs uppercase tracking-[0.3em] text-[var(--accent)]">
                  Tasks
                </p>
                <ul className="mt-3 space-y-2 text-sm">
                  {tasks.length === 0 ? (
                    <li className="text-[var(--accent)]">目標はまだありません。</li>
                  ) : (
                    tasks.map((task) => (
                      <li key={task.task_id}>
                        [{task.status}] {task.content}
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
