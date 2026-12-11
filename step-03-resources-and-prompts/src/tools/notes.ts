import type { McpServer, ServerNotifier } from "@modelcontextprotocol/server";
import { env } from "cloudflare:workers";
import { z } from "zod";
import { createNote, deleteNote, getNote, listNotes, summaryOf } from "../notes-store.ts";

// ---- Shared schemas -------------------------------------------------------

// The custom error tells the model how to get a valid ID, instead of only "Invalid UUID".
const NoteId = z
	.uuid({ error: "id must be a note ID (a UUID) from list_notes or create_note. Call list_notes to find it." })
	.describe("The note's ID, as returned by create_note or list_notes.");

// Tags are short lowercase slugs, so "Work" and "work " can't become two different tags.
export const Tag = z
	.string()
	.trim()
	.toLowerCase()
	.regex(/^[a-z0-9][a-z0-9-]{0,29}$/, {
		error: "A tag is 1 to 30 characters: lowercase letters, digits and hyphens, starting with a letter or digit. Example: \"work\" or \"follow-up\".",
	});

const NoteSummarySchema = z.object({
	id: z.string(),
	title: z.string(),
	tags: z.array(z.string()),
	createdAt: z.string().describe("When the note was created, in ISO 8601 (UTC)."),
});

const NoteSchema = NoteSummarySchema.extend({ body: z.string() });

// A clear, recoverable error that points the model to its next step.
function notFound(id: string) {
	return {
		isError: true,
		content: [
			{ type: "text" as const, text: `No note has the ID ${id}. If list_notes still shows it, it was deleted in the last minute: the list can take up to a minute to catch up. Otherwise call list_notes to see the IDs that exist.` },
		],
	};
}

// KV can fail (a network blip or a rate limit). Catch it and say what to do, rather than
// throwing and handing the model an opaque protocol error. Details go to the Worker log, not the model.
function storageError(action: string, error: unknown) {
	console.error(`notes: ${action} failed`, error);
	return {
		isError: true,
		content: [
			{
				type: "text" as const,
				text: `Could not ${action} because the notes store did not answer. Nothing was changed. Try the same call again in a moment.`,
			},
		],
	};
}

// ---- Tools ---------------------------------------------------------------

// notify comes from the MCP handler in index.ts. After a note is created or deleted we call
// notify.resourcesChanged(), so clients that are listening know the note:// list changed.
export function registerNoteTools(server: McpServer, notify: ServerNotifier): void {
	server.registerTool(
		"list_notes",
		{
			title: "List notes",
			description:
				"List saved notes, newest last. Returns each note's ID, title, tags and creation time, but not its body: use get_note to read one note in full. Returns at most `limit` notes; if `nextCursor` is present, call again with it to get the next page. Pass `tag` to list only the notes with that tag. A note created or deleted in the last minute may not show up correctly yet.",
			inputSchema: z.object({
				limit: z
					.number()
					.int()
					.min(1)
					.max(50)
					.default(20)
					.describe("How many notes to return, from 1 to 50. Defaults to 20."),
				cursor: z
					.string()
					.min(1)
					.max(1000)
					.optional()
					.describe("The nextCursor from a previous list_notes call, to get the next page. Leave it out for the first page."),
				tag: Tag.optional().describe("Only list notes with this tag, for example \"work\". Leave it out to list every note."),
			}),
			outputSchema: z.object({
				notes: z.array(NoteSummarySchema),
				nextCursor: z.string().optional(),
			}),
			annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
		},
		async ({ limit, cursor, tag }) => {
			let result: Awaited<ReturnType<typeof listNotes>>;
			try {
				result = await listNotes(env.NOTES, { limit, cursor, tag });
			} catch (error) {
				if (cursor) {
					// A cursor that is stale or was changed by the model. Starting again always works.
					return {
						isError: true,
						content: [
							{
								type: "text" as const,
								text: "That cursor is not valid or has expired. Call list_notes again without a cursor to start from the first page.",
							},
						],
					};
				}
				return storageError("list the notes", error);
			}
			// Short text for people and for hosts that ignore structuredContent; the full data is in structuredContent.
			const lines = result.notes.map(
				(note) => `- ${note.title} (ID ${note.id})${note.tags.length ? ` [${note.tags.join(", ")}]` : ""}`,
			);
			const more = result.nextCursor ? "\nMore notes exist: call list_notes again with nextCursor." : "";
			const text =
				result.notes.length === 0
					? cursor
						? "No more notes: this was the last page."
						: tag
							? `No notes have the tag "${tag}".`
							: "There are no notes yet."
					: `Found ${result.notes.length} note(s):\n${lines.join("\n")}${more}`;
			return {
				content: [{ type: "text", text }],
				structuredContent: result,
			};
		},
	);

	server.registerTool(
		"get_note",
		{
			title: "Read a note",
			description:
				"Read one note in full, including its body, by its ID. If you don't know the ID, call list_notes first.",
			inputSchema: z.object({ id: NoteId }),
			outputSchema: NoteSchema,
			annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
		},
		async ({ id }) => {
			let note: Awaited<ReturnType<typeof getNote>>;
			try {
				note = await getNote(env.NOTES, id);
			} catch (error) {
				return storageError("read the note", error);
			}
			if (!note) return notFound(id);
			return {
				content: [
					{
						type: "text",
						text: `Note "${note.title}" (created ${note.createdAt}${note.tags.length ? `, tags: ${note.tags.join(", ")}` : ""}):\n${note.body}`,
					},
				],
				structuredContent: { ...note },
			};
		},
	);

	server.registerTool(
		"create_note",
		{
			title: "Create a note",
			description:
				"Save a new note with a title, a body and optional tags. Use this when the user asks you to write down, save or remember something. Returns the new note's ID. It never changes an existing note.",
			inputSchema: z.object({
				title: z.string().trim().min(1).max(120).describe("A short title for the note, up to 120 characters."),
				body: z.string().trim().min(1).max(5000).describe("The text of the note, up to 5,000 characters."),
				tags: z
					.array(Tag)
					.max(5)
					.optional()
					.describe("Up to 5 tags to group the note by, for example [\"work\", \"ideas\"]. Lowercase letters, digits and hyphens."),
			}),
			outputSchema: NoteSummarySchema,
			annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
		},
		async ({ title, body, tags }) => {
			let note: Awaited<ReturnType<typeof createNote>>;
			try {
				note = await createNote(env.NOTES, { title, body, tags });
			} catch (error) {
				return storageError("save the note", error);
			}
			const summary = summaryOf(note);
			// Tell listening clients that the note:// resource list changed.
			notify.resourcesChanged();
			return {
				content: [{ type: "text", text: `Created note "${note.title}" with ID ${note.id}.` }],
				structuredContent: summary,
			};
		},
	);

	server.registerTool(
		"delete_note",
		{
			title: "Delete a note",
			description:
				"Permanently delete one note by its ID. Use this only when the user asks to delete or remove a specific note. This cannot be undone.",
			inputSchema: z.object({ id: NoteId }),
			outputSchema: z.object({ id: z.string(), deleted: z.literal(true) }),
			// Destructive, so hosts ask the user before running it. Deleting the same ID twice changes nothing more.
			annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
		},
		async ({ id }) => {
			let deleted: boolean;
			try {
				deleted = await deleteNote(env.NOTES, id);
			} catch (error) {
				return storageError("delete the note", error);
			}
			if (!deleted) return notFound(id);
			notify.resourcesChanged();
			return {
				content: [{ type: "text", text: `Deleted note ${id}.` }],
				structuredContent: { id, deleted: true as const },
			};
		},
	);
}
