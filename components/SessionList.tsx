"use client";

import type { SessionRecord } from "@/lib/types/models";
import SessionCard from "./SessionCard";

type SessionListProps = {
  sessions: SessionRecord[];
};

export default function SessionList({ sessions }: SessionListProps) {
  if (sessions.length === 0) {
    return (
      <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-lg text-[var(--accent-strong)] shadow-sm">
        まだセッションがありません。右上のボタンから新規セッションを作成してください。
      </div>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {sessions.map((session) => (
        <SessionCard key={session.id} session={session} />
      ))}
    </div>
  );
}
