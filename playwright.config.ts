import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";
import { defineConfig } from "@playwright/test";
import { generateVAPIDKeys } from "web-push";

const baseURL = "http://127.0.0.1:3199";
const vapid = generateVAPIDKeys();

export default defineConfig({
  testDir: "./tests",
  globalSetup: "./tests/limpar-dados.ts",
  workers: 1,
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3199",
    url: baseURL + "/api/saude",
    env: {
      CHOPP_DATA_DIR: path.join(tmpdir(), `chopp-bi-e2e-${randomUUID()}`),
      DATABASE_URL: "",
      POSTGRES_URL: "",
      BLOB_READ_WRITE_TOKEN: "",
      BLOB_STORE_ID: "",
      VERCEL: "",
      ADMIN_KEY: "admin-e2e",
      EVENT_INVITE_KEY: "convite-e2e",
      VAPID_PUBLIC_KEY: vapid.publicKey,
      VAPID_PRIVATE_KEY: vapid.privateKey,
    },
  },
});
