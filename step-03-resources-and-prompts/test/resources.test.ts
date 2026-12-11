import type { ServerNotifier } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { createServer } from "../src/server.ts";
import { callMcp } from "./mcp.ts";

async function createNote(args: Record<string, unknown>) {
	const { body } = await callMcp("tools/call", { name: "create_note", arguments: args });
	return body.result.structuredContent as { id: string; title: string; tags: string[] };
}

describe("note:// resources", () => {
	it("advertises the note://{id} template", async () => {
		const { body } = await callMcp("resources/templates/list");
		expect(body.result.resourceTemplates).toEqual([
			expect.objectContaining({ name: "note", uriTemplate: "note://{id}", mimeType: "text/markdown" }),
		]);
	});

	it("lists a new note and reads it back as markdown", async () => {
		const note = await createNote({ title: "Resource test", body: "Read me as a resource.", tags: ["Test"] });
		expect(note.tags).toEqual(["test"]); // tags are lowercased

		const list = await callMcp("resources/list");
		const uris = list.body.result.resources.map((r: { uri: string }) => r.uri);
		expect(uris).toContain(`note://${note.id}`);

		const read = await callMcp("resources/read", { uri: `note://${note.id}` });
		expect(read.body.result.contents).toEqual([
			{
				uri: `note://${note.id}`,
				mimeType: "text/markdown",
				text: "# Resource test\n\nTags: test\n\nRead me as a resource.\n",
			},
		]);
	});

	it("answers a missing or malformed note with a not-found error, not empty contents", async () => {
		for (const uri of ["note://00000000-0000-4000-8000-000000000000", "note://not-an-id"]) {
			const { body } = await callMcp("resources/read", { uri });
			expect(body.result).toBeUndefined();
			expect(body.error.code).toBe(-32602);
			expect(body.error.message).toContain(uri);
		}
	});
});

describe("tags", () => {
	it("list_notes with a tag returns only the notes that have it", async () => {
		const tagged = await createNote({ title: "Tagged", body: "x", tags: ["filter-me", "other"] });
		const untagged = await createNote({ title: "Untagged", body: "y" });

		const { body } = await callMcp("tools/call", { name: "list_notes", arguments: { tag: "filter-me" } });
		const ids = body.result.structuredContent.notes.map((n: { id: string }) => n.id);
		expect(ids).toContain(tagged.id);
		expect(ids).not.toContain(untagged.id);
	});

	it("removes a deleted note from its tag", async () => {
		const note = await createNote({ title: "Gone soon", body: "z", tags: ["temp-tag"] });
		await callMcp("tools/call", { name: "delete_note", arguments: { id: note.id } });
		const { body } = await callMcp("tools/call", { name: "list_notes", arguments: { tag: "temp-tag" } });
		expect(body.result.structuredContent.notes).toEqual([]);
		expect(body.result.content[0].text).toBe('No notes have the tag "temp-tag".');
	});

	it("rejects a bad tag with a message that shows the format", async () => {
		const { body } = await callMcp("tools/call", {
			name: "create_note",
			arguments: { title: "t", body: "b", tags: ["has space"] },
		});
		const text = JSON.stringify(body);
		expect(text).toContain("lowercase letters, digits and hyphens");
	});
});

// The end-to-end path (a held-open subscriptions/listen stream receiving the event) is checked
// by hand with curl against `npm run dev`: the test runtime refuses to let one request write into
// another request's open stream. Here we check our side of it: create and delete call the notifier.
describe("list-changed notification", () => {
	function handlerWithSpy() {
		let calls = 0;
		const spy = { resourcesChanged: () => void calls++ } as unknown as ServerNotifier;
		const handler = createMcpHandler(() => createServer(spy), { route: "/mcp" });
		const call = async (name: string, args: Record<string, unknown>) => {
			const response = await handler(
				new Request("https://example.com/mcp", {
					method: "POST",
					headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
					body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
				}),
				env,
				{ waitUntil() {}, passThroughOnException() {}, props: {} } as unknown as ExecutionContext,
			);
			const text = await response.text();
			return JSON.parse(text.slice(text.indexOf("{")).split("\n")[0]);
		};
		return { call, calls: () => calls };
	}

	it("is sent once when a note is created and once when it is deleted", async () => {
		const { call, calls } = handlerWithSpy();
		const created = await call("create_note", { title: "Announce me", body: "Listeners should hear about this." });
		expect(calls()).toBe(1);
		await call("delete_note", { id: created.result.structuredContent.id });
		expect(calls()).toBe(2);
	});

	it("is not sent when nothing changed", async () => {
		const { call, calls } = handlerWithSpy();
		await call("list_notes", {});
		await call("delete_note", { id: "00000000-0000-4000-8000-000000000000" });
		expect(calls()).toBe(0);
	});
});
