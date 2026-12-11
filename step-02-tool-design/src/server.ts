import { McpServer } from "@modelcontextprotocol/server";
import { registerNoteTools } from "./tools/notes.ts";

// Called once per request by the handler in index.ts. Building a fresh server each time
// means no request can see another request's state, even when many run in the same isolate.
// The notes themselves live in Workers KV, never in this object.
export function createServer(): McpServer {
	const server = new McpServer({ name: "learn-mcp-step-02", version: "0.2.0" });

	registerNoteTools(server);

	return server;
}
