import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

// config: true makes the tests read cloudflare.config.ts, so they run in the real Workers runtime.
export default defineConfig({
	plugins: [cloudflareTest({ config: true })],
	test: {
		// The first test in each file waits for the local Workers runtime to start,
		// which can take over 5 seconds on Windows. 20 seconds leaves room without hiding real hangs.
		testTimeout: 20_000,
	},
});
