import { defineConfig } from "vitest/config";
import { mbot2Environments } from "./src/tools/mbot2/environmentPlugin";

export default defineConfig({
  plugins: [mbot2Environments()],
  test: { include: ["src/**/*.test.{ts,tsx}"] },
});
