import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: {
    // Lets tests use the "@/..." import shortcut from tsconfig.json.
    tsconfigPaths: true,
  },
  test: {
    environment: "jsdom",
    // Replaces the Anthropic and Supabase libraries with fakes in every test (no real API calls).
    setupFiles: ["./src/test/setup.ts"],
  },
});
