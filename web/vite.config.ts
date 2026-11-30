import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: rootDir,
  base: "/facadec/",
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
      "@facadec": path.resolve(rootDir, "../src")
    }
  }
});
