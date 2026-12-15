import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

// The Python server (state_server.py :8000) serves the built dist/, so in
// production the API is same-origin. The dev proxy maps the same API paths to
// :8000 so fetch code uses relative paths identically in dev and prod.
const API = ["/session", "/live", "/capture", "/eval", "/logs", "/models", "/scenario", "/health", "/state", "/history", "/metrics", "/frame.jpg", "/trials"];

export default defineConfig({
  base: "./", // relative asset paths so dist/ works when served from Python
  plugins: [react(), tailwindcss()],
  build: {
    outDir: "dist",
    rollupOptions: {
      input: {
        dashboard: fileURLToPath(new URL("./index.html", import.meta.url)),
        presentation: fileURLToPath(new URL("./presentation.html", import.meta.url)),
      },
    },
  },
  server: {
    proxy: Object.fromEntries(
      API.map((p) => [p, { target: "http://localhost:8000", changeOrigin: false }]),
    ),
  },
});
