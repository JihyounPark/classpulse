import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

const baseURL = "http://127.0.0.1:4174/classpulse/";
export default defineConfig({
  ...base,
  testDir: "tests/pages",
  use: { ...base.use, baseURL, locale: "ko-KR" },
  webServer: {
    ...base.webServer,
    command:
      "npm run build:pages && vite preview --outDir dist-pages --host 127.0.0.1 --port 4174 --strictPort --bypass-lock",
    url: baseURL,
  },
});
