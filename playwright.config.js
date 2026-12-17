// Test a production build with a private local relay, never the developer's saved park.
import { randomUUID } from "node:crypto";
import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4181";
const relay = "127.0.0.1:8791";

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 90000,
  expect: { timeout: 15000 },
  use: {
    baseURL,
    // The separate headless shell lacks pointer lock. Use the full browser in headless mode.
    channel: "chromium",
    viewport: { width: 1280, height: 720 },
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: `npm run relay:dev -- --ip 127.0.0.1 --port 8791 --inspector-port 9231 --persist-to .wrangler/e2e/${randomUUID()}`,
      env: { WRANGLER_SEND_METRICS: "false" },
      url: `http://${relay}`,
    },
    {
      command: "npm run build -- --outDir .wrangler/preview && npm run preview -- --outDir .wrangler/preview --host 127.0.0.1 --port 4181 --strictPort",
      env: { VITE_MULTIPLAYER_HOST: relay, VITE_PUBLIC_POSTHOG_KEY: "" },
      url: baseURL,
      timeout: 120000,
    },
  ],
});
