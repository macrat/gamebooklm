"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { SessionRecord } from "@/lib/types/models";

const formatDate = (value: string) => {
  const date = new Date(value);
  return date.toLocaleString("ja-JP", { dateStyle: "medium" });
};

type SessionCardProps = {
  session: SessionRecord;
};

export default function SessionCard({ session }: SessionCardProps) {
  const router = useRouter();
  const [isRenaming, setIsRenaming] = useState(false);
  const [title, setTitle] = useState(session.title);
  const [isWorking, setIsWorking] = useState(false);
  const [workingAction, setWorkingAction] = useState<"rename" | "delete" | null>(null);
  const isBusy = isWorking;

  const submitRename = async () => {
    if (!title.trim()) return;
    // 保存処理中に再送信されるのを防ぎ、二重更新を避ける。
    if (isWorking) return;
    setIsWorking(true);
    setWorkingAction("rename");
    try {
      await fetch("/api/session", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: session.id, title: title.trim() }),
      });
      setIsRenaming(false);
      router.refresh();
    } finally {
      setIsWorking(false);
      setWorkingAction(null);
    }
  };

  const removeSession = async () => {
    if (!confirm("このセッションを削除しますか？")) return;
    // 削除中に別操作を受け付けないようにする。
    if (isWorking) return;
    setIsWorking(true);
    setWorkingAction("delete");
    try {
      await fetch("/api/session", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: session.id }),
      });
      router.refresh();
    } finally {
      setIsWorking(false);
      setWorkingAction(null);
    }
  };

  return (
    <article className="flex flex-col gap-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
      <div className="flex flex-col gap-2">
        {isRenaming ? (
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            disabled={isBusy}
            className="w-full rounded-xl border border-[var(--border)] bg-white/60 px-3 py-2 text-lg disabled:cursor-not-allowed disabled:opacity-60"
            placeholder="セッション名"
          />
        ) : (
          <h3 className="text-2xl font-semibold text-[var(--accent-strong)]">
            {session.title}
          </h3>
        )}
        <p className="text-sm text-[var(--accent)]">
          開始日: {formatDate(session.created_at)}
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        {/* 明るいアクセントでも視認できるよう文字色を固定する。 */}
        <Link
          href={`/session/${session.id}`}
          aria-disabled={isBusy}
          className={`rounded-full bg-[var(--accent-strong)] px-4 py-2 text-sm font-semibold text-[var(--accent-contrast)] shadow ${
            isBusy ? "pointer-events-none opacity-60" : ""
          }`}
        >
          再開する
        </Link>
        {isRenaming ? (
          <button
            type="button"
            onClick={submitRename}
            disabled={isBusy}
            className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--foreground)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isBusy && workingAction === "rename" ? "保存中..." : "保存"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIsRenaming(true)}
            disabled={isBusy}
            className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--foreground)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            リネーム
          </button>
        )}
        <button
          type="button"
          onClick={removeSession}
          disabled={isBusy}
          className="rounded-full border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isBusy && workingAction === "delete" ? "削除中..." : "削除"}
        </button>
      </div>
    </article>
  );
}
