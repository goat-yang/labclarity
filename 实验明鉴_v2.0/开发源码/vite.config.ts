import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  base: "./",
  optimizeDeps: { entries: ["index.html"] },
  build: { rollupOptions: { output: { inlineDynamicImports: true } } },
  server: {
    host: true,
    allowedHosts: [".loca.lt", ".trycloudflare.com"],
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
