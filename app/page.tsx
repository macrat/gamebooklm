import Link from "next/link";

import * as types from "@/lib/types";
import { defaultDB } from "@/lib/db";
import Header from "@/components/Header";

import styles from "./page.module.css";

async function SessionList() {
  let sessions: types.SessionMetadata[];
  try {
    const db = await defaultDB();
    sessions = await db.listSessions();
  } catch (error) {
    console.error("Error fetching sessions:", error);
    return <div className={styles.sessionlist}>Failed to fetch sessions</div>;
  }

  return (
    <ul className={styles.sessionList}>
      {sessions.map((session: types.SessionMetadata) => (
        <li key={session.id}>
          <Link
            href={`/${session.id}`}
            className={`${styles.sessionLink} border-button`}
          >
            <b>{session.title}</b>({session.gameTime} at {session.location})
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Index() {
  return (
    <div>
      <Header title="GamebookLM" />
      <SessionList />
      <div className={styles.newGameButtonContainer}>
        <Link href="/new" className="fill-button">
          新しいゲームを始める
        </Link>
      </div>
    </div>
  );
}
