import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		// Each step deploys as its own Worker, so earlier steps stay live while they are graded.
		name: "learn-mcp-step-02",
		// The day this step was created, in UTC. No nodejs_compat flag: it is on by default from 2026-08-04.
		compatibilityDate: "2026-12-10",
		entrypoint,
		env: {
			// The notes live in Workers KV, which every copy of the Worker can read.
			// Paste the id printed by `npx cf kv namespaces create --title learn-mcp-step-02-notes`.
			NOTES: bindings.kv({ id: "ebb7d2b3fa0b45f39189966aa47676ae" }),
		},
	},
});
