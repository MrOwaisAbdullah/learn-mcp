import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

// One Zod schema gives the TypeScript type, the runtime check and the JSON Schema the model reads.
export const GreetInput = z.object({
	name: z
		.string()
		.trim()
		.min(1)
		.max(100)
		.describe('The name of the person to greet, for example "Ayesha".'),
});

export const GreetOutput = z.object({
	greeting: z.string().describe("The greeting, ready to show to the user."),
});

export type GreetResult = z.infer<typeof GreetOutput>;

// Plain function, so tests can call it without going through MCP.
export function greet(name: string): GreetResult {
	return { greeting: `Hello, ${name}! Welcome to Stockroom.` };
}

export function registerGreet(server: McpServer): void {
	server.registerTool(
		"greet",
		{
			title: "Greet a person",
			description:
				"Greet a person by name. Use this when the user asks you to say hello to, welcome or greet someone. Returns a short greeting.",
			inputSchema: GreetInput,
			outputSchema: GreetOutput,
			// Reads nothing and changes nothing, so clients can call it without asking the user.
			annotations: { readOnlyHint: true, openWorldHint: false },
		},
		async ({ name }) => {
			const result = greet(name);
			return {
				content: [{ type: "text", text: result.greeting }],
				structuredContent: result,
			};
		},
	);
}
