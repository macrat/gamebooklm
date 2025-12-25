import NewSessionModal from "@/components/NewSessionModal";
import SessionList from "@/components/SessionList";
import { listSessions } from "@/lib/db/queries";

export default function Home() {
  const sessions = listSessions();

  return (
    <div className="min-h-screen bg-[var(--background)] px-6 py-10">
      <header className="mx-auto flex w-full max-w-6xl flex-col gap-6 rounded-3xl border border-[var(--border)] bg-[var(--surface-strong)] p-8 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="space-y-2">
          <p className="text-sm uppercase tracking-[0.3em] text-[var(--accent)]">
            GamebookLM
          </p>
          <h1 className="text-4xl font-semibold text-[var(--accent-strong)] md:text-5xl">
            物語の扉を開く
          </h1>
          <p className="max-w-xl text-base text-[var(--foreground)]">
            LLMがゲームマスターとなり、あなただけのソロTRPGを進行します。セッションは自由に作成・編集・巻き戻し可能です。
          </p>
        </div>
        <NewSessionModal />
      </header>

      <main className="mx-auto mt-10 w-full max-w-6xl space-y-6">
        <h2 className="text-2xl font-semibold text-[var(--accent-strong)]">
          セッション一覧
        </h2>
        <SessionList sessions={sessions} />
      </main>
    </div>
  );
}
