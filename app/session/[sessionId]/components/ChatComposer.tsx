"use client";

import { useState } from "react";

type ChatComposerProps = {
  onSend: (content: string) => Promise<void>;
  disabled?: boolean;
};

export default function ChatComposer({ onSend, disabled }: ChatComposerProps) {
  const [content, setContent] = useState("");

  const send = async () => {
    // 送信中は二重投稿を防ぐために送信処理を止める。
    if (disabled) return;
    if (!content.trim()) return;
    const value = content.trim();
    setContent("");
    await onSend(value);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    await send();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey) return;
    event.preventDefault();
    void send();
  };

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-3 rounded-3xl border border-[var(--border)] bg-[var(--surface-strong)] p-4"
    >
      <textarea
        value={content}
        onChange={(event) => setContent(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="行動や質問を入力"
        className="min-h-[120px] w-full resize-none rounded-2xl border border-[var(--border)] bg-white/70 p-3 disabled:cursor-not-allowed disabled:opacity-60"
        disabled={disabled}
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-[var(--accent)]">
          Enterで送信 / Shift+Enterで改行
        </span>
        {/* 送信ボタンの文字が背景に埋もれないよう対比色を指定する。 */}
        <button
          type="submit"
          disabled={disabled}
          className="rounded-full bg-[var(--accent-strong)] px-5 py-2 text-sm font-semibold text-[var(--accent-contrast)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {disabled ? "送信中..." : "送信"}
        </button>
      </div>
    </form>
  );
}
