export function formatSseEvent(event: string, data: string = "") {
  // SSEは1行ずつdataフィールドを持つため、改行を分解して整形する。
  const dataLines = data.split("\n").map((line) => `data: ${line}`);
  // イベント境界を明確にするため、末尾に空行をもう一つ追加する。
  return [`event: ${event}`, ...dataLines, "", ""].join("\n");
}
