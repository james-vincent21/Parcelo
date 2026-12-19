import { defineConfig } from "tsup";

/**
 * Production build: one ESM bundle in dist/. npm dependencies stay external
 * (installed on the server); workspace packages are TypeScript source, so they
 * are bundled in.
 */
export default defineConfig({
  entry: ["src/server.ts"],
  format: ["esm"],
  platform: "node",
  target: "node22",
  outDir: "dist",
  clean: true,
  sourcemap: true,
  noExternal: [/^@parcelo\//],
});
