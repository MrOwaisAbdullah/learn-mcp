import { describe, expect, it } from "vitest";
import { callMcp } from "./mcp.ts";

describe("summarize_notes prompt", () => {
	it("is listed with one optional tag argument", async () => {
		const { body } = await callMcp("prompts/list");
		expect(body.result.prompts).toEqual([
			expect.objectContaining({
				name: "summarize_notes",
				arguments: [expect.objectContaining({ name: "tag", required: false })],
			}),
		]);
	});

	it("without a tag, tells the model to list every note and read each one", async () => {
		const { body } = await callMcp("prompts/get", { name: "summarize_notes", arguments: {} });
		const [message] = body.result.messages;
		expect(message.role).toBe("user");
		expect(message.content.text).toContain("Summarize all of my notes.");
		expect(message.content.text).toContain("Call list_notes.");
		expect(message.content.text).toContain("nextCursor");
		expect(message.content.text).toContain("note://<id>");
		expect(message.content.text).toContain("get_note");
	});

	it("with a tag, passes the tag to list_notes", async () => {
		const { body } = await callMcp("prompts/get", { name: "summarize_notes", arguments: { tag: "Work" } });
		const text = body.result.messages[0].content.text;
		expect(text).toContain('Summarize my notes tagged "work".'); // lowercased, like tags on notes
		expect(text).toContain('Call list_notes with tag "work".');
	});

	it("rejects a tag that could never match a note", async () => {
		const { body } = await callMcp("prompts/get", { name: "summarize_notes", arguments: { tag: "not a tag!" } });
		expect(body.result).toBeUndefined();
		expect(body.error.code).toBe(-32602);
	});
});
