export type AgentStatus = {
  agent: "narrator" | "searcher" | "archivist";
  state: "start" | "done";
};

export type AgentStatusCallback = (status: AgentStatus) => void;

export function notifyAgentStatus(
  callback: AgentStatusCallback | undefined,
  status: AgentStatus
) {
  // 状態通知は任意にできるよう、コールバックがあるときだけ発火する。
  callback?.(status);
}
