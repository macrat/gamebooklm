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

  const submitRename = async () => {
    if (!title.trim()) return;
    setIsWorking(true);
    await fetch("/api/session", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: session.id, title: title.trim() }),
    });
    setIsWorking(false);
    setIsRenaming(false);
    router.refresh();
  };

  const removeSession = async () => {
    if (!confirm("このセッションを削除しますか？")) return;
    setIsWorking(true);
    await fetch("/api/session", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: session.id }),
    });
    setIsWorking(false);
    router.refresh();
  };

  return (
    <article className="flex flex-col gap-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
      <div className="flex flex-col gap-2">
        {isRenaming ? (
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="w-full rounded-xl border border-[var(--border)] bg-white/60 px-3 py-2 text-lg"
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
        <Link
          href={`/session/${session.id}`}
          className="rounded-full bg-[var(--accent-strong)] px-4 py-2 text-sm font-semibold text-white shadow"
        >
          再開する
        </Link>
        {isRenaming ? (
          <button
            type="button"
            onClick={submitRename}
            disabled={isWorking}
            className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--foreground)]"
          >
            保存
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIsRenaming(true)}
            className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--foreground)]"
          >
            リネーム
          </button>
        )}
        <button
          type="button"
          onClick={removeSession}
          disabled={isWorking}
          className="rounded-full border border-red-300 px-4 py-2 text-sm font-semibold text-red-700"
        >
          削除
        </button>
      </div>
    </article>
  );
}
