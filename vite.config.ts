import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// El puerto del servidor de estado (Express + WebSocket). En desarrollo, Vite
// reenvía /api y /ws a ese servidor para que el panel y los overlays hablen
// con la misma fuente de verdad.
const PUERTO_SERVIDOR = Number(process.env.PUERTO ?? 4545);

export default defineConfig({
  root: "web",
  plugins: [react()],
  build: {
    outDir: "../dist/web",
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      "/api": `http://localhost:${PUERTO_SERVIDOR}`,
      "/ws": { target: `ws://localhost:${PUERTO_SERVIDOR}`, ws: true },
    },
  },
  test: {
    root: ".",
    globals: true,
    include: ["src/**/*.test.ts"],
  },
});
