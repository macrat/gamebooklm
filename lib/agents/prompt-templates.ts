import fs from "node:fs";
import path from "node:path";

const templateCache = new Map<string, string>();

export function loadPromptTemplate(templateName: string) {
  const cached = templateCache.get(templateName);
  if (cached) return cached;

  // プロンプト文面の試行錯誤をコードから切り離しつつ、毎回のI/Oを避けるためにキャッシュする。
  const filePath = path.join(
    process.cwd(),
    "lib",
    "agents",
    "prompts",
    `${templateName}.txt`
  );
  const content = fs.readFileSync(filePath, "utf8").trimEnd();
  templateCache.set(templateName, content);
  return content;
}
