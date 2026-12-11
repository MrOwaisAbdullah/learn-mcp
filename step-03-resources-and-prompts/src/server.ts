import { McpServer, type ServerNotifier } from "@modelcontextprotocol/server";
import { registerSummarizeNotesPrompt } from "./prompts/summarize-notes.ts";
import { registerNoteResources } from "./resources/notes.ts";
import { registerNoteTools } from "./tools/notes.ts";

// Called once per request by the handler in index.ts. Building a fresh server each time
// means no request can see another request's state, even when many run in the same isolate.
// The notes themselves live in Workers KV, never in this object.
// notify is the handler's notifier: the one thing shared between requests, used to tell
// listening clients that the note list changed.
export function createServer(notify: ServerNotifier): McpServer {
	const server = new McpServer({ name: "learn-mcp-step-03", version: "0.3.0" });

	registerNoteTools(server, notify);
	registerNoteResources(server);
	registerSummarizeNotesPrompt(server);

	return server;
}
