import { resolve } from "node:path";

export default {
  resolve: {
    alias: {
      "@moonshot-ai/testkit/vitest/preset": resolve(
        import.meta.dirname,
        "../../../../../packages/testkit/src/vitest/preset.ts"
      ),
    },
  },
  test: {
    name: "watch-pr",
    include: ["*.test.ts"],
    setupFiles: ["./vitest.setup.mts"],
  },
};
