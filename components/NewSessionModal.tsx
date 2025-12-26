"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function NewSessionModal() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [intro, setIntro] = useState("");
  const [isWorking, setIsWorking] = useState(false);

  const createSession = async () => {
    if (!title.trim()) return;
    // 処理中に連打されると二重作成になるため、進行中は無視する。
    if (isWorking) return;
    setIsWorking(true);
    const response = await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: title.trim(), intro: intro.trim() || null }),
    });
    const data = await response.json();
    setIsWorking(false);
    if (data?.session?.id) {
      setOpen(false);
      setTitle("");
      setIntro("");
      router.push(`/session/${data.session.id}`);
      router.refresh();
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-full bg-[var(--accent-strong)] px-5 py-2 text-sm font-semibold text-white shadow disabled:cursor-not-allowed disabled:opacity-60"
        disabled={isWorking}
      >
        新規セッション
      </button>

      {open ? (
        <div className="absolute right-0 top-14 z-20 w-[340px] rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-lg">
          <div className="flex flex-col gap-3">
            <div>
              <label className="text-sm font-semibold text-[var(--accent-strong)]">
                セッション名
              </label>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                disabled={isWorking}
                className="mt-2 w-full rounded-xl border border-[var(--border)] bg-white/70 px-3 py-2 disabled:cursor-not-allowed disabled:opacity-60"
                placeholder="例: 霧の都アーカイブ"
              />
            </div>
            <div>
              <label className="text-sm font-semibold text-[var(--accent-strong)]">
                シナリオ要望 / プレイヤー名
              </label>
              <textarea
                value={intro}
                onChange={(event) => setIntro(event.target.value)}
                disabled={isWorking}
                className="mt-2 h-24 w-full rounded-xl border border-[var(--border)] bg-white/70 px-3 py-2 disabled:cursor-not-allowed disabled:opacity-60"
                placeholder="世界観や主人公名など"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={createSession}
                disabled={isWorking}
                className="flex-1 rounded-full bg-[var(--accent-strong)] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isWorking ? "作成中..." : "作成する"}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={isWorking}
                className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--foreground)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                閉じる
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
