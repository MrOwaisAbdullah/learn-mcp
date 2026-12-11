import { describe, expect, it } from "vitest";
import { callMcp } from "./mcp.ts";

// Calls a tool over /mcp and returns its result object.
async function callTool(name: string, args: Record<string, unknown>) {
	const { body } = await callMcp("tools/call", { name, arguments: args });
	return body.result ?? body;
}

describe("notes tools over /mcp", () => {
	it("lists exactly the four note tools", async () => {
		const { body } = await callMcp("tools/list");
		const names = body.result.tools.map((tool: { name: string }) => tool.name).sort();
		expect(names).toEqual(["create_note", "delete_note", "get_note", "list_notes"]);
	});

	it("marks delete_note as destructive and the readers as read-only", async () => {
		const { body } = await callMcp("tools/list");
		const byName = Object.fromEntries(
			body.result.tools.map((tool: { name: string; annotations: object }) => [tool.name, tool.annotations]),
		);
		expect(byName.delete_note).toMatchObject({ destructiveHint: true, readOnlyHint: false });
		expect(byName.list_notes).toMatchObject({ readOnlyHint: true });
		expect(byName.get_note).toMatchObject({ readOnlyHint: true });
	});

	it("creates, reads, lists and deletes a note", async () => {
		const created = await callTool("create_note", { title: "Call Karachi Foods", body: "Ask about the March order." });
		const id = created.structuredContent.id;
		expect(id).toMatch(/^[0-9a-f-]{36}$/);

		const read = await callTool("get_note", { id });
		expect(read.structuredContent).toMatchObject({ id, title: "Call Karachi Foods", body: "Ask about the March order." });

		const listed = await callTool("list_notes", {});
		expect(listed.structuredContent.notes.map((n: { id: string }) => n.id)).toContain(id);

		const deleted = await callTool("delete_note", { id });
		expect(deleted.structuredContent).toEqual({ id, deleted: true });

		const after = await callTool("get_note", { id });
		expect(after.isError).toBe(true);
		expect(after.content[0].text).toContain("list_notes");
	});

	it("pages through notes with limit and nextCursor", async () => {
		for (let i = 1; i <= 3; i++) {
			await callTool("create_note", { title: `Page test ${i}`, body: "x" });
		}
		const first = await callTool("list_notes", { limit: 2 });
		expect(first.structuredContent.notes).toHaveLength(2);
		expect(first.structuredContent.nextCursor).toBeTruthy();
		const second = await callTool("list_notes", { limit: 2, cursor: first.structuredContent.nextCursor });
		expect(second.structuredContent.notes.length).toBeGreaterThanOrEqual(1);
	});

	it("returns a recoverable error when deleting a note that does not exist", async () => {
		const result = await callTool("delete_note", { id: crypto.randomUUID() });
		expect(result.isError).toBe(true);
	});

	it("rejects input that breaks the schema", async () => {
		const noTitle = await callTool("create_note", { title: "", body: "text" });
		expect(noTitle.isError ?? noTitle.error).toBeTruthy();
		const badId = await callTool("get_note", { id: "not-a-uuid" });
		expect(badId.isError ?? badId.error).toBeTruthy();
		const bigLimit = await callTool("list_notes", { limit: 500 });
		expect(bigLimit.isError ?? bigLimit.error).toBeTruthy();
	});
});

describe("text summaries", () => {
	it("gives a short readable line, not raw JSON", async () => {
		const created = await callTool("create_note", { title: "Restock rice", body: "Order 40 bags." });
		const id = created.structuredContent.id;
		const read = await callTool("get_note", { id });
		expect(read.content[0].text).toBe(`Note "Restock rice" (created ${read.structuredContent.createdAt}):\nOrder 40 bags.`);
		const listed = await callTool("list_notes", {});
		expect(listed.content[0].text).toContain(`- Restock rice (ID ${id})`);
		expect(listed.content[0].text.startsWith("{")).toBe(false);
	});
});

describe("errors the model can act on", () => {
	it("explains how to get a valid ID when the ID is malformed", async () => {
		const result = await callTool("get_note", { id: "abc" });
		expect(result.isError).toBe(true);
		expect(result.content[0].text).toContain("Call list_notes");
	});

	it("does not claim there are no notes when a later page is empty", async () => {
		await callTool("create_note", { title: "Only note", body: "x" });
		const result = await callTool("list_notes", { cursor: "bogus-cursor" });
		expect(result.content[0].text).not.toBe("There are no notes yet.");
	});
});
