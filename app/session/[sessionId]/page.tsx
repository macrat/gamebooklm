import Link from "next/link";
import { notFound } from "next/navigation";
import SessionShell from "./components/SessionShell";
import {
  getScene,
  getSession,
  getSessionIntro,
  listEntities,
  listMessages,
  listRelations,
  listTasks,
  readEntity,
} from "@/lib/db/queries";

export default async function SessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const session = getSession(sessionId);
  if (!session) return notFound();

  const messages = listMessages(session.id, session.current_generation_id);
  const intro = getSessionIntro(session.id);
  const entities = listEntities(session.id, session.current_generation_id)
    .map((entity) => readEntity(session.id, session.current_generation_id, entity.uuid))
    .filter((entity) => entity !== null);
  const relations = listRelations(session.id, session.current_generation_id);
  const tasks = listTasks(session.id, session.current_generation_id);
  const scene = getScene(session.id, session.current_generation_id) ?? null;

  return (
    <div className="min-h-screen bg-[var(--background)] px-6 py-10">
      <header className="mx-auto mb-8 flex w-full max-w-6xl flex-col gap-4">
        <Link
          href="/"
          className="text-sm font-semibold uppercase tracking-[0.3em] text-[var(--accent)]"
        >
          ← セッション一覧へ
        </Link>
        <p className="text-xl text-[var(--accent-strong)]">進行中の物語を管理します。</p>
      </header>

      <main className="mx-auto w-full max-w-6xl">
        <SessionShell
          session={session}
          messages={messages}
          intro={intro}
          entities={entities}
          relations={relations}
          tasks={tasks}
          scene={scene}
        />
      </main>
    </div>
  );
}
