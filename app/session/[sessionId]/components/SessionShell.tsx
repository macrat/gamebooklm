"use client";

import { useState } from "react";
import type {
  EntityView,
  MessageRecord,
  RelationRecord,
  SceneRecord,
  SessionRecord,
  SessionIntroRecord,
  TaskRecord,
} from "@/lib/types/models";
import StoryPanel from "./StoryPanel";
import WorldPanel from "./WorldPanel";

export type SessionShellProps = {
  session: SessionRecord;
  messages: MessageRecord[];
  intro: SessionIntroRecord | null;
  entities: EntityView[];
  relations: RelationRecord[];
  tasks: TaskRecord[];
  scene: SceneRecord | null;
};

export default function SessionShell({
  session,
  messages,
  intro,
  entities,
  relations,
  tasks,
  scene,
}: SessionShellProps) {
  const [activeTab, setActiveTab] = useState<"story" | "world">("story");

  return (
    <section className="rounded-[32px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-[var(--accent)]">
            Session
          </p>
          <h2 className="text-3xl font-semibold text-[var(--accent-strong)]">
            {session.title}
          </h2>
        </div>
        <div className="flex gap-2">
          {/* タブの選択状態でも文字が埋もれないよう対比色を使う。 */}
          <button
            type="button"
            onClick={() => setActiveTab("story")}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
              activeTab === "story"
                ? "bg-[var(--accent-strong)] text-[var(--accent-contrast)]"
                : "border border-[var(--border)] text-[var(--foreground)]"
            }`}
          >
            ストーリー
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("world")}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
              activeTab === "world"
                ? "bg-[var(--accent-strong)] text-[var(--accent-contrast)]"
                : "border border-[var(--border)] text-[var(--foreground)]"
            }`}
          >
            ワールド
          </button>
        </div>
      </div>

      <div className="pt-6">
        {activeTab === "story" ? (
          <StoryPanel
            sessionId={session.id}
            initialMessages={messages}
            currentGenerationId={session.current_generation_id}
            intro={intro}
          />
        ) : (
          <WorldPanel
            sessionId={session.id}
            entities={entities}
            relations={relations}
            tasks={tasks}
            scene={scene}
          />
        )}
      </div>
    </section>
  );
}
