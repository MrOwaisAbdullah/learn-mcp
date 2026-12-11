// All reads and writes of notes go through this file, so the KV key format lives in one place.
// It takes the KV namespace as a parameter, which keeps it easy to test.

export interface Note {
	id: string;
	title: string;
	body: string;
	createdAt: string;
}

// Kept in each key's KV metadata, so list_notes can show titles without reading every note.
export interface NoteSummary {
	id: string;
	title: string;
	createdAt: string;
}

const PREFIX = "note:";
const keyFor = (id: string) => `${PREFIX}${id}`;

export async function createNote(
	kv: KVNamespace,
	input: { title: string; body: string },
): Promise<Note> {
	const note: Note = {
		id: crypto.randomUUID(),
		title: input.title,
		body: input.body,
		createdAt: new Date().toISOString(),
	};
	const summary: NoteSummary = { id: note.id, title: note.title, createdAt: note.createdAt };
	await kv.put(keyFor(note.id), JSON.stringify(note), { metadata: summary });
	return note;
}

export async function getNote(kv: KVNamespace, id: string): Promise<Note | null> {
	return kv.get<Note>(keyFor(id), "json");
}

export async function listNotes(
	kv: KVNamespace,
	options: { limit: number; cursor?: string },
): Promise<{ notes: NoteSummary[]; nextCursor?: string }> {
	const page = await kv.list<NoteSummary>({ prefix: PREFIX, limit: options.limit, cursor: options.cursor });
	const notes = page.keys.flatMap((key) => (key.metadata ? [key.metadata] : []));
	return page.list_complete ? { notes } : { notes, nextCursor: page.cursor };
}

// Returns false when there was no such note, so the tool can say so instead of pretending.
export async function deleteNote(kv: KVNamespace, id: string): Promise<boolean> {
	const existing = await kv.get(keyFor(id));
	if (existing === null) return false;
	await kv.delete(keyFor(id));
	return true;
}
