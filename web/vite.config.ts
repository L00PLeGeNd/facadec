import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: rootDir,
  base: "/toolc/",
  publicDir: "public",
  server: {
    fs: {
      allow: [path.resolve(rootDir, "..")]
    }
  },
  build: {
    outDir: path.resolve(rootDir, "dist"),
    emptyOutDir: true
  },
  resolve: {
    alias: {
      "@toolc": path.resolve(rootDir, "../src")
    }
  }
});
