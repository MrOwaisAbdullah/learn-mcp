// ⚠️ DELIBERATELY BAD. This file exists only for the step 02 comparison in TOOL-DESIGN.md.
// It is never imported by server.ts, so the deployed server does not offer it.
// Compare it line by line with create_note in notes.ts.
import type { McpServer } from "@modelcontextprotocol/server";
import { env } from "cloudflare:workers";
import { z } from "zod";

export function registerBadCreateNote(server: McpServer): void {
	server.registerTool(
		// Vague name: "save" what? A file, a setting, a draft order? Nothing ties it to notes.
		"save",
		{
			// No title, no description, no annotations, no output schema.
			inputSchema: z.object({
				// Loose schema: no limits, no .describe(), and a catch-all field the model must guess at.
				text: z.string(),
				extra: z.unknown().optional(),
			}),
		},
		async ({ text }) => {
			await env.NOTES.put(`note:${crypto.randomUUID()}`, text);
			// Bare success with no ID: the model can't read, list or delete what it just made.
			return { content: [{ type: "text", text: "ok" }] };
		},
	);
}
