import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ command }) => {
  // Local `web:dev` always serves at `/` so users can open http://127.0.0.1:5173/
  // even if VITE_BASE is set in the shell. GitHub Pages sets VITE_BASE=/facadec/ for builds.
  const base = command === "serve" ? "/" : process.env.VITE_BASE || "/";

  return {
    root: rootDir,
    base,
    publicDir: "public",
    server: {
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      open: "/",
      fs: {
        allow: [path.resolve(rootDir, "..")]
      }
    },
    preview: {
      host: "127.0.0.1",
      port: 4173,
      strictPort: true,
      open: base === "/" ? "/" : base
    },
    build: {
      outDir: path.resolve(rootDir, "dist"),
      emptyOutDir: true,
      chunkSizeWarningLimit: 900
    },
    resolve: {
      alias: {
        "@facadec": path.resolve(rootDir, "../src")
      }
    }
  };
});
