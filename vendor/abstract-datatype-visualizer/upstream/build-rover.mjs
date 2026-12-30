import { resolve } from "node:path";
import { build } from "esbuild";

// Use the same entry for the browser and the worker regression tests.
// Headless compilation needs neither Monaco's DOM nor the graphics libraries.
await build({
  entryPoints: ["src/rover/worker.ts"],
  bundle: true,
  format: "esm",
  target: "es2022",
  outfile:
    process.argv[2] ??
    "../../../public/abstract-datatype-visualizer/rover.worker.js",
  drop: ["console"],
  plugins: [
    {
      name: "online-ide-headless",
      setup(builder) {
        builder.onResolve({ filter: /\/SystemModule(\.ts)?$/ }, () => ({
          path: resolve("src/rover/CoreModule.ts"),
        }));
        builder.onResolve({ filter: /^(monaco-editor|\/assets\/)/ }, () => ({
          path: "editor-only",
          namespace: "empty",
        }));
        builder.onLoad({ filter: /.*/, namespace: "empty" }, () => ({
          contents: "module.exports = {}",
        }));
      },
    },
  ],
});
