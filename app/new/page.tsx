"use client";

import { useState, useEffect } from "react";

import Header from "@/components/Header";
import Modal from "@/components/Modal";
import InputArea from "@/components/InputArea";

import styles from "./page.module.css";

export default function NewGame() {
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = (prompt: string) => {
    setGenerating(true);

    fetch("/api/sessions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prompt }),
    })
      .then((response) => {
        if (response.ok) {
          return response.json();
        } else {
          throw new Error("Failed to create session");
        }
      })
      .then((data) => {
        window.location.href = `/${data.id}`;
      })
      .catch((error) => {
        console.error("Error creating session:", error);
        setGenerating(false);
        setError(
          "セッションの作成に失敗しました。\n時間をおいて再度お試しください。",
        );
        setTimeout(() => setError(null), 5000);
      });
  };

  return (
    <>
      <Header title="新しいゲームを始める" backHref="/" />
      {generating && <GeneratingModal />}
      {error && (
        <Modal>
          <div className={styles.error}>
            <pre>{error}</pre>
            <button onClick={() => setError(null)} className="fill-button">
              閉じる
            </button>
          </div>
        </Modal>
      )}
      <InputArea
        placeholder="世界観、シナリオ、プレイヤーキャラクターの設定などを自由に入力してください。"
        buttonText="開始"
        onSubmit={onSubmit}
        disabled={generating}
        resetAfterSubmit={false}
      />
    </>
  );
}

function GeneratingModal() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCount((prev) => (prev + 1) % 4);
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  return (
    <Modal>
      <div className={styles.generating}>
        <div>
          生成中{".".repeat(count)}
          {" ".repeat(3 - count)}
        </div>
      </div>
    </Modal>
  );
}
