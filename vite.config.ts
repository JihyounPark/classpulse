import { mkdirSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  base: "/classpulse/",
  build: {
    rollupOptions: {
      input:
        process.env.STUDENT_ONLY === "1"
          ? { student: "student.html" }
          : { app: "index.html", student: "student.html" },
    },
  },
  plugins: [react(), tailwind(), {
    name: "student-directory-entry",
    apply: "build",
    writeBundle({ dir }) {
      if (!dir) throw Error("Missing build output directory");
      mkdirSync(join(dir, "students"), { recursive: true });
      copyFileSync(join(dir, "student.html"), join(dir, "students", "index.html"));
    },
  }],
});
