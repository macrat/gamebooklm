"use client";

import { useState } from "react";
import type { MessageRecord } from "@/lib/types/models";

type MessageItemProps = {
  message: MessageRecord;
  onRollback: () => void;
  onUpdate: (content: string) => void;
  onDelete: () => void;
  isBusy?: boolean;
  // イントロなど巻き戻し対象外のメッセージに合わせて操作ボタンを制御する。
  allowRollback?: boolean;
  allowEdit?: boolean;
  allowDelete?: boolean;
};

export default function MessageItem({
  message,
  onRollback,
  onUpdate,
  onDelete,
  isBusy = false,
  allowRollback = true,
  allowEdit = true,
  allowDelete = true,
}: MessageItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);

  const roleLabel = message.role === "user" ? "Player" : "Narrator";

  const buildExcerpt = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return "空のメッセージ";
    return trimmed.length > 40 ? `${trimmed.slice(0, 40)}...` : trimmed;
  };

  const confirmRollback = () => {
    // 巻き戻しの影響を事前に伝えて、誤操作による履歴消失を防ぐ。
    const excerpt = buildExcerpt(message.content);
    const ok = confirm(
      `「${excerpt}」まで巻き戻します。\n以降のメッセージとワールド状態が戻ります。実行しますか？`
    );
    if (ok) {
      onRollback();
    }
  };

  const confirmDelete = () => {
    // 削除対象を明示し、ユーザーが内容を確認してから操作できるようにする。
    const excerpt = buildExcerpt(message.content);
    const ok = confirm(`「${excerpt}」を削除します。実行しますか？`);
    if (ok) {
      onDelete();
    }
  };

  const saveEdit = async () => {
    if (!draft.trim()) return;
    await onUpdate(draft.trim());
    setIsEditing(false);
  };

  return (
    <article
      className={`rounded-3xl border p-4 shadow-sm ${
        message.role === "user"
          ? "border-[var(--border)] bg-[var(--surface)]"
          : "border-transparent bg-[var(--surface-strong)]"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs uppercase tracking-[0.25em] text-[var(--accent)]">
          {roleLabel}
        </p>
        <div className="flex gap-2">
          {allowRollback ? (
            <button
              type="button"
              onClick={confirmRollback}
              disabled={isBusy}
              className="text-xs font-semibold text-[var(--accent-strong)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              ここまで巻き戻す
            </button>
          ) : null}
          {allowEdit ? (
            <button
              type="button"
              onClick={() => setIsEditing((value) => !value)}
              disabled={isBusy}
              className="text-xs font-semibold text-[var(--foreground)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              編集
            </button>
          ) : null}
          {allowDelete ? (
            <button
              type="button"
              onClick={confirmDelete}
              disabled={isBusy}
              className="text-xs font-semibold text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              削除
            </button>
          ) : null}
        </div>
      </div>

      {isEditing ? (
        <div className="mt-3 space-y-3">
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            className="min-h-[120px] w-full rounded-2xl border border-[var(--border)] bg-white/70 p-3"
          />
          <div className="flex gap-2">
            {/* 編集中の保存ボタンは強調色でも可読性を保つ。 */}
            <button
              type="button"
              onClick={saveEdit}
              className="rounded-full bg-[var(--accent-strong)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)]"
            >
              保存
            </button>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="rounded-full border border-[var(--border)] px-4 py-2 text-xs font-semibold text-[var(--foreground)]"
            >
              キャンセル
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-3 whitespace-pre-wrap text-base leading-relaxed text-[var(--foreground)]">
          {message.content}
        </p>
      )}
    </article>
  );
}
