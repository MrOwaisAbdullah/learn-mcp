// All reads and writes of notes go through this file, so the KV key format lives in one place.
// It takes the KV namespace as a parameter, which keeps it easy to test.
//
// Keys:
//   note:<id>             the full note as JSON, with its summary in the key's metadata
//   tag:<tag>:<id>        an empty index entry per tag, with the same summary as metadata,
//                         so "notes tagged X" is one KV list call that pages correctly

export interface Note {
	id: string;
	title: string;
	body: string;
	tags: string[];
	createdAt: string;
}

// Kept in each key's KV metadata, so listing can show titles and tags without reading every note.
export interface NoteSummary {
	id: string;
	title: string;
	tags: string[];
	createdAt: string;
}

const NOTE_PREFIX = "note:";
const noteKey = (id: string) => `${NOTE_PREFIX}${id}`;
const tagPrefix = (tag: string) => `tag:${tag}:`;
const tagKey = (tag: string, id: string) => `${tagPrefix(tag)}${id}`;

export function summaryOf(note: Note): NoteSummary {
	return { id: note.id, title: note.title, tags: note.tags, createdAt: note.createdAt };
}

export async function createNote(
	kv: KVNamespace,
	input: { title: string; body: string; tags?: string[] },
): Promise<Note> {
	const note: Note = {
		id: crypto.randomUUID(),
		title: input.title,
		body: input.body,
		// Duplicates would write the same index key twice, so drop them.
		tags: [...new Set(input.tags ?? [])],
		createdAt: new Date().toISOString(),
	};
	const summary = summaryOf(note);
	// Index entries first: if the note write then fails, a stray index entry only points at
	// a missing note (get_note says "not found"), which is safer than a note missing from its tag.
	await Promise.all(note.tags.map((tag) => kv.put(tagKey(tag, note.id), "", { metadata: summary })));
	await kv.put(noteKey(note.id), JSON.stringify(note), { metadata: summary });
	return note;
}

export async function getNote(kv: KVNamespace, id: string): Promise<Note | null> {
	const note = await kv.get<Note>(noteKey(id), "json");
	// Notes saved before tags existed have no tags field.
	return note ? { ...note, tags: note.tags ?? [] } : null;
}

export async function listNotes(
	kv: KVNamespace,
	options: { limit: number; cursor?: string; tag?: string },
): Promise<{ notes: NoteSummary[]; nextCursor?: string }> {
	const prefix = options.tag ? tagPrefix(options.tag) : NOTE_PREFIX;
	const page = await kv.list<NoteSummary>({ prefix, limit: options.limit, cursor: options.cursor });
	const notes = page.keys.flatMap((key) => (key.metadata ? [{ ...key.metadata, tags: key.metadata.tags ?? [] }] : []));
	return page.list_complete ? { notes } : { notes, nextCursor: page.cursor };
}

// Returns false when there was no such note, so the tool can say so instead of pretending.
export async function deleteNote(kv: KVNamespace, id: string): Promise<boolean> {
	const existing = await getNote(kv, id);
	if (existing === null) return false;
	await kv.delete(noteKey(id));
	await Promise.all(existing.tags.map((tag) => kv.delete(tagKey(tag, id))));
	return true;
}
