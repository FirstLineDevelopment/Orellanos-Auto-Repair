import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig(({ command }) => {
  if (command !== "serve") throw new Error("The review config is serve-only and cannot build.");
  return { base: "./", server: { host: "127.0.0.1", port: 4178, strictPort: true }, preview: { host: "127.0.0.1", port: 4178, strictPort: true }, build: { rollupOptions: { input: { index: resolve(__dirname, "index.html"), "coming-soon": resolve(__dirname, "coming-soon.html") } } } };
});
