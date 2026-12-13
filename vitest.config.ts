import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    exclude: ["node_modules", ".next", ".bridge"],
  },
  resolve: {
    alias: {
      "@": path.resolve(process.cwd()),
    },
  },
});