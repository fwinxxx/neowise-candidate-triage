import { defineConfig } from "@playwright/test";

const port = process.env.TEST_PORT || "3100";
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  use: { baseURL },
  webServer: {
    command: "node server.mjs",
    env: { PORT: port },
    url: baseURL,
  },
});
