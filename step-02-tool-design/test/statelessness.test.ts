import { expect, it } from "vitest";
import { callMcp } from "./mcp.ts";

// If any state leaked between requests (for example one McpServer shared at module level),
// concurrent calls could see each other's arguments. Each reply must carry its own title,
// and each note must be readable afterwards, because it was saved in KV, not in memory.
it("handles 20 concurrent create_note calls, each with its own note", async () => {
	const titles = Array.from({ length: 20 }, (_, i) => `Order follow-up ${i + 1}`);

	const replies = await Promise.all(
		titles.map((title, i) =>
			callMcp("tools/call", { name: "create_note", arguments: { title, body: "Check stock." } }, i + 1),
		),
	);

	const ids = replies.map(({ status, body }, i) => {
		expect(status).toBe(200);
		expect(body.id).toBe(i + 1);
		expect(body.result.structuredContent.title).toBe(titles[i]);
		return body.result.structuredContent.id as string;
	});
	expect(new Set(ids).size).toBe(20);

	const read = await callMcp("tools/call", { name: "get_note", arguments: { id: ids[7] } });
	expect(read.body.result.structuredContent.title).toBe(titles[7]);
});
