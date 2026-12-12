import { defineConfig } from "@playwright/test";

const host = "127.0.0.1";
const port = 4178;
const baseURL = `http://${host}:${port}`;
export default defineConfig({
  testDir: "./tests",
  use: { baseURL },
  webServer: {
    command: `./node_modules/.bin/vite --config vite.review.config.js --host ${host} --port ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120000
  }
});
