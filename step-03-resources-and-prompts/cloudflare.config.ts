import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		// Each step deploys as its own Worker, so earlier steps stay live while they are graded.
		name: "learn-mcp-step-03",
		// The day this step was created, in UTC. No nodejs_compat flag: it is on by default from 2026-08-04.
		compatibilityDate: "2026-12-10",
		entrypoint,
		env: {
			// The notes live in Workers KV, which every copy of the Worker can read.
			// Paste the id printed by `npx cf kv namespaces create --title learn-mcp-step-03-notes`.
			NOTES: bindings.kv({ id: "9a2004d6d1f148b2abf8009a14585ad0" }),
		},
	},
});
