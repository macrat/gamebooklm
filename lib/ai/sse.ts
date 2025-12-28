export function formatSseEvent(event: string, data: string = "") {
  // SSEは1行ずつdataフィールドを持つため、改行を分解して整形する。
  const dataLines = data.split("\n").map((line) => `data: ${line}`);
  // イベント境界を明確にするため、末尾に空行をもう一つ追加する。
  return [`event: ${event}`, ...dataLines, "", ""].join("\n");
}

export type SseEvent = {
  event: string;
  data: string;
};

export function createSseParser() {
  let buffer = "";
  let currentEvent = "";
  let dataLines: string[] = [];

  const flush = () => {
    if (!currentEvent) return null;
    const data = dataLines.join("\n");
    const event = { event: currentEvent, data };
    currentEvent = "";
    dataLines = [];
    return event;
  };

  return (chunk: string) => {
    // 途中で分割されたSSE行を復元するためにバッファへ蓄積する。
    buffer += chunk;
    const events: SseEvent[] = [];

    while (true) {
      const newlineIndex = buffer.indexOf("\n");
      if (newlineIndex === -1) break;

      const rawLine = buffer.slice(0, newlineIndex);
      buffer = buffer.slice(newlineIndex + 1);
      const line = rawLine.replace(/\r$/, "");

      if (line === "") {
        const event = flush();
        if (event) events.push(event);
        continue;
      }

      if (line.startsWith("event:")) {
        currentEvent = line.slice(6).trim();
        continue;
      }

      if (line.startsWith("data:")) {
        const content = line.slice(5);
        // SSE仕様に合わせ、コロン直後の半角スペース1つだけを取り除く。
        dataLines.push(content.startsWith(" ") ? content.slice(1) : content);
      }
    }

    return events;
  };
}
