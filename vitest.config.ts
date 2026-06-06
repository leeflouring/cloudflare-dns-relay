import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": "/app",
      "@worker": "/worker",
    },
  },
  test: {
    environment: "jsdom",
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: [
        "app/lib/api.ts",
        "app/lib/cloudflare-token-storage.ts",
        "app/lib/snapshot.ts",
        "app/modules/templates/template-utils.ts",
        "worker/**/*.ts",
      ],
      thresholds: {
        branches: 75,
        functions: 80,
        lines: 80,
        statements: 80,
      },
    },
  },
});
