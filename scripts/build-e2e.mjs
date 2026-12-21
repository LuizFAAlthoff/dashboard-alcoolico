// Build usado pelos testes: liga o feed (desativado em produção depois da confra).
import { spawnSync } from "node:child_process";

const r = spawnSync("npx", ["next", "build"], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: { ...process.env, NEXT_PUBLIC_FEED_ATIVO: "1" },
});
process.exit(r.status ?? 1);
