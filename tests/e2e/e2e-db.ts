import os from "os";
import path from "path";

const nonce = `${process.pid}-${Date.now()}`;

export const e2eDbPath = path.join(os.tmpdir(), `rpglm-e2e-${nonce}.sqlite`);
