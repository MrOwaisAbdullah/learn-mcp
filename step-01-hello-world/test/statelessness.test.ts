import { expect, it } from "vitest";
import { callMcp } from "./mcp.ts";

// If any state leaked between requests (for example one McpServer shared at module level),
// concurrent calls could see each other's arguments. Each reply must carry its own name.
it("answers 20 concurrent greet calls, each with its own name", async () => {
	const names = Array.from({ length: 20 }, (_, i) => `Customer ${i + 1}`);

	const replies = await Promise.all(
		names.map((name, i) =>
			callMcp("tools/call", { name: "greet", arguments: { name } }, i + 1),
		),
	);

	replies.forEach(({ status, body }, i) => {
		expect(status).toBe(200);
		expect(body.id).toBe(i + 1);
		expect(body.result.structuredContent.greeting).toBe(
			`Hello, ${names[i]}! Welcome to Stockroom.`,
		);
	});
});
