import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:4173/classpulse/";
export default defineConfig({
  testDir: "tests/e2e",
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command: "vite preview --host 127.0.0.1 --strictPort --bypass-lock",
    url: baseURL,
  },
});
