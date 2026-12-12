import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
export default defineConfig({
  plugins: [react()],
  resolve: { alias: {
    react: fileURLToPath(new URL("./node_modules/react", import.meta.url)),
    "react-router-dom": fileURLToPath(new URL("./node_modules/react-router-dom", import.meta.url)),
  } },
  server: { fs: { allow: [fileURLToPath(new URL("../lms", import.meta.url))] } },
  // vite.config.ts injects the stylesheet hash; tests only need it to exist.
  define: { __CSS_VERSION__: JSON.stringify("test") },
  test: {
    environment: "jsdom",
    include: ["src/studio/**/*.test.tsx", "src/seo/**/*.test.tsx", "src/seo/**/*.test.ts", "src/pages/**/*.test.ts", "src/community/**/*.test.tsx", "src/lib/**/*.test.tsx", "src/learning/**/*.test.tsx", "src/notes/**/*.test.ts"],
    setupFiles: ["./src/studio/test-setup.ts"],
  },
});
