import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:4173/classpulse/";
export default defineConfig({
  testDir: "tests/e2e",
  reporter: process.env.CI ? "dot" : "list",
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command:
      "vite build --outDir dist-e2e && vite preview --outDir dist-e2e --host 127.0.0.1 --strictPort --bypass-lock",
    url: baseURL,
    reuseExistingServer: false,
    env: {
      VITE_SUPABASE_URL: "https://classpulse-test.supabase.co",
      VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_only",
    },
  },
});
