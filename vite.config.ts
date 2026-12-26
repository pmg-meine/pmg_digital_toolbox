import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { mbot2Environments } from "./src/tools/mbot2/environmentPlugin";
import { execFileSync } from "node:child_process";

function getBuildHash(): string {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

export default defineConfig({
  plugins: [react(), mbot2Environments()],
  worker: { format: "es" },
  define: {
    "import.meta.env.VITE_BUILD_HASH": JSON.stringify(getBuildHash()),
    "import.meta.env.VITE_BUILD_TIME": JSON.stringify(new Date().toISOString()),
  },
  base: process.env.DEPLOY_BASE || "/pmg_digital_toolbox/",
});
