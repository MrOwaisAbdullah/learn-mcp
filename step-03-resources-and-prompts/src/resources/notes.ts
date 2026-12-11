import { type McpServer, ResourceNotFoundError, ResourceTemplate } from "@modelcontextprotocol/server";
import { env } from "cloudflare:workers";
import { z } from "zod";
import { getNote, listNotes, type Note } from "../notes-store.ts";

// The same notes the tools work on, exposed as resources: note://<id>.
// Tools are for the model to act; resources are for the app (or the user) to pick a note
// and attach it as context, without the model having to call get_note.

const IdSchema = z.uuid();
// resources/list returns one page. KV lists at most 1000 keys per call, which is plenty here.
const LIST_LIMIT = 1000;

// The note as a small markdown document: the title as a heading, tags, then the body.
export function noteAsMarkdown(note: Note): string {
	const tags = note.tags.length ? `Tags: ${note.tags.join(", ")}\n\n` : "";
	return `# ${note.title}\n\n${tags}${note.body}\n`;
}

export function registerNoteResources(server: McpServer): void {
	server.registerResource(
		"note",
		new ResourceTemplate("note://{id}", {
			// Called for resources/list: one entry per note, read from the KV key metadata only.
			list: async () => {
				const { notes } = await listNotes(env.NOTES, { limit: LIST_LIMIT });
				return {
					resources: notes.map((note) => ({
						uri: `note://${note.id}`,
						name: note.title,
						title: note.title,
						description: note.tags.length ? `Note tagged ${note.tags.join(", ")}` : "Note",
						mimeType: "text/markdown",
						annotations: { lastModified: note.createdAt },
					})),
				};
			},
		}),
		{
			title: "Note",
			description: "One saved note as markdown: its title, tags and body.",
			mimeType: "text/markdown",
			// Notes can be deleted at any time, and they are this user's data: don't share or keep a cached copy long.
			cacheHint: { ttlMs: 30_000, cacheScope: "private" },
		},
		// Called for resources/read with a note://<id> URI.
		async (uri, variables) => {
			const id = Array.isArray(variables.id) ? variables.id[0] : variables.id;
			// A URI that isn't a real note ID can't name a note: same answer as a missing note.
			if (!IdSchema.safeParse(id).success) throw new ResourceNotFoundError(uri.href);
			const note = await getNote(env.NOTES, id as string);
			// The spec says a missing resource is an error (-32602), never an empty result.
			if (!note) throw new ResourceNotFoundError(uri.href);
			return {
				contents: [{ uri: uri.href, mimeType: "text/markdown", text: noteAsMarkdown(note) }],
			};
		},
	);
}
